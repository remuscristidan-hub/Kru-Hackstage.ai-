import { connection } from 'next/server'

import { fail, NO_STORE, UUID_RE } from '@/lib/db/access'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// GET /api/artists/[id]/followers: câți fani urmăresc artistul și dacă tu ești unul dintre ei.
// 200 { artist_id, followers, following }. Sesiunea e opțională: fără ea, following e false.
// Fanii își văd în bază doar propriile rânduri din artist_follows (RLS), deci numărul îl
// dă ruta, cu cheia secretă, fără să spună cine sunt fanii. 400 id greșit, 404 artist inexistent.

export async function GET(_request: Request, ctx: RouteContext<'/api/artists/[id]/followers'>) {
  await connection()
  const { id } = await ctx.params
  if (!UUID_RE.test(id)) return fail(400, 'Artist id must be a uuid.')

  const admin = createAdminClient()
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  const uid = claimsData?.claims?.sub

  const [{ data: artist, error: artistError }, { count, error: countError }, mine] = await Promise.all([
    admin.from('artists').select('id').eq('id', id).maybeSingle(),
    admin.from('artist_follows').select('artist_id', { count: 'exact', head: true }).eq('artist_id', id),
    uid
      ? supabase.from('artist_follows').select('artist_id').eq('artist_id', id).eq('profile_id', uid).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ])
  if (artistError || countError || mine.error) {
    console.error('GET /api/artists/[id]/followers: lookup failed', artistError?.code, countError?.code, mine.error?.code)
    return fail(500, 'Could not load the followers.')
  }
  if (!artist) return fail(404, 'Artist not found.')

  return Response.json({ artist_id: id, followers: count ?? 0, following: Boolean(mine.data) }, { headers: NO_STORE })
}
