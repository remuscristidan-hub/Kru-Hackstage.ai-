import { connection } from 'next/server'

import { type Admin, fail, friendSnapPaths, NO_STORE, requireAccount, signPaths, UUID_RE } from '@/lib/db/access'

// /api/friends/snaps/[snapId] (contracte.md, Ghid §12). Doar cu cont.
//
// POST { caption?: string } (cel mult 80 de caractere): publică poza după
//   upload. Serverul verifică întâi că poza din spate a ajuns; selfie-ul intră
//   doar dacă a ajuns și el. Abia apoi scrie rândul, deci realtime-ul anunță
//   doar poze care există. 201 { snap: { id, profile_id, caption, created_at,
//   back_url, front_url } }; un al doilea apel dă 200 cu aceeași poză. 409
//   { reason: 'photo_missing' } dacă poza din spate n-a ajuns.
//
// DELETE: îți ștergi poza (fișierele, apoi rândul). 200 { deleted: true };
//   404 dacă poza nu există sau nu e a ta.

type SnapRow = {
  id: string
  profile_id: string
  caption: string | null
  created_at: string
  back_path: string
  front_path: string | null
}

async function signedSnap(admin: Admin, row: SnapRow) {
  const urls = await signPaths(admin, 'friend-snaps', row.front_path ? [row.back_path, row.front_path] : [row.back_path])
  return {
    id: row.id,
    profile_id: row.profile_id,
    caption: row.caption,
    created_at: row.created_at,
    back_url: urls.get(row.back_path) ?? null,
    front_url: row.front_path ? (urls.get(row.front_path) ?? null) : null,
  }
}

async function fileExists(admin: Admin, path: string): Promise<boolean> {
  // exists() întoarce { data: false } când fișierul lipsește și aruncă la alte erori.
  const { data } = await admin.storage.from('friend-snaps').exists(path)
  return data === true
}

export async function POST(request: Request, ctx: RouteContext<'/api/friends/snaps/[snapId]'>) {
  await connection()

  const { snapId } = await ctx.params
  if (!UUID_RE.test(snapId)) return fail(400, 'Snap id must be a uuid.')
  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  let caption: string | null = null
  try {
    const body = (await request.json()) as { caption?: unknown } | null
    if (body && body.caption !== undefined && body.caption !== null) {
      if (typeof body.caption !== 'string') return fail(400, 'caption must be a string.', 'invalid_body')
      const trimmed = body.caption.trim()
      if (trimmed.length > 80) return fail(400, 'caption has at most 80 characters.', 'invalid_body')
      caption = trimmed.length > 0 ? trimmed : null
    }
  } catch {
    // body gol: fără caption
  }

  const paths = friendSnapPaths(uid, snapId)

  const { data: existing, error: existingError } = await admin
    .from('friend_snaps')
    .select('id, profile_id, caption, created_at, back_path, front_path')
    .eq('id', snapId)
    .maybeSingle()
  if (existingError) {
    console.error('POST /api/friends/snaps/[snapId]: lookup failed', existingError.code)
    return fail(500, 'Could not publish the snap.')
  }
  if (existing) {
    if (existing.profile_id !== uid) return fail(404, 'Snap not found.')
    return Response.json({ snap: await signedSnap(admin, existing) }, { status: 200, headers: NO_STORE })
  }

  let backThere: boolean
  let frontThere: boolean
  try {
    ;[backThere, frontThere] = await Promise.all([fileExists(admin, paths.back), fileExists(admin, paths.front)])
  } catch (error) {
    console.error('POST /api/friends/snaps/[snapId]: storage check failed', (error as { status?: number })?.status)
    return fail(500, 'Could not publish the snap.')
  }
  if (!backThere) return fail(409, 'Upload the photo first.', 'photo_missing')

  const { data: row, error: insertError } = await admin
    .from('friend_snaps')
    .insert({ id: snapId, profile_id: uid, back_path: paths.back, front_path: frontThere ? paths.front : null, caption })
    .select('id, profile_id, caption, created_at, back_path, front_path')
    .single()
  if (insertError) {
    console.error('POST /api/friends/snaps/[snapId]: insert failed', insertError.code)
    return fail(500, 'Could not publish the snap.')
  }

  return Response.json({ snap: await signedSnap(admin, row) }, { status: 201, headers: NO_STORE })
}

export async function DELETE(_request: Request, ctx: RouteContext<'/api/friends/snaps/[snapId]'>) {
  await connection()

  const { snapId } = await ctx.params
  if (!UUID_RE.test(snapId)) return fail(400, 'Snap id must be a uuid.')
  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  const { data: row, error } = await admin
    .from('friend_snaps')
    .select('id')
    .eq('id', snapId)
    .eq('profile_id', uid)
    .maybeSingle()
  if (error) {
    console.error('DELETE /api/friends/snaps/[snapId]: lookup failed', error.code)
    return fail(500, 'Could not delete the snap.')
  }
  if (!row) return fail(404, 'Snap not found.')

  const paths = friendSnapPaths(uid, snapId)
  const { error: removeError } = await admin.storage.from('friend-snaps').remove([paths.back, paths.front])
  if (removeError) {
    console.error('DELETE /api/friends/snaps/[snapId]: removal failed', removeError.message)
    return fail(500, 'Could not delete the snap.')
  }
  const { error: deleteError } = await admin.from('friend_snaps').delete().eq('id', snapId)
  if (deleteError) {
    console.error('DELETE /api/friends/snaps/[snapId]: delete failed', deleteError.code)
    return fail(500, 'Could not delete the snap.')
  }

  return Response.json({ deleted: true }, { status: 200, headers: NO_STORE })
}
