import { connection } from 'next/server'

import { fail, NO_STORE, requireAccount, UUID_RE } from '@/lib/db/access'

// DELETE /api/friends/[profileId] (contracte.md, Ghid §12): refuzi o cerere,
// îți retragi cererea sau scoți un prieten. Doar cu cont.
// 200 { removed: true } (sau false, dacă nu era nicio relație).

export async function DELETE(_request: Request, ctx: RouteContext<'/api/friends/[profileId]'>) {
  await connection()

  const { profileId } = await ctx.params
  if (!UUID_RE.test(profileId)) return fail(400, 'Profile id must be a uuid.')
  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  const { data, error } = await admin
    .from('friendships')
    .delete()
    .or(
      `and(requester_id.eq.${uid},addressee_id.eq.${profileId}),and(requester_id.eq.${profileId},addressee_id.eq.${uid})`,
    )
    .select('requester_id')
  if (error) {
    console.error('DELETE /api/friends/[profileId]: delete failed', error.code)
    return fail(500, 'Could not remove the friend.')
  }
  return Response.json({ removed: data.length > 0 }, { status: 200, headers: NO_STORE })
}
