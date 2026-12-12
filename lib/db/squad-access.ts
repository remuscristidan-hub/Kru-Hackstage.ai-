import 'server-only'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// Verificarea comună pentru pozele din squad (contracte.md, Ghid §11):
// fanul din sesiune are cont complet și e membru în squad.
// - fără sesiune: 401;
// - sesiune anonimă sau cont incomplet (fără acord, vârstă sau poză): 403
//   { reason: 'account_required' };
// - squad inexistent: 404; fanul nu e membru: 403 { reason: 'not_member' }.
// Doar în rutele API (folosește cheia secretă).

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
}

export function fail(status: number, error: string, reason?: string) {
  return Response.json(reason ? { error, reason } : { error }, { status, headers: NO_STORE })
}

type Admin = ReturnType<typeof createAdminClient>

export type SquadAccess = { ok: true; uid: string; admin: Admin } | { ok: false; response: Response }

export async function accountMemberOf(squadId: string): Promise<SquadAccess> {
  if (!UUID_RE.test(squadId)) {
    return { ok: false, response: fail(400, 'Squad id must be a uuid.') }
  }

  const supabase = await createClient()
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
  const claims = claimsData?.claims
  if (claimsError || !claims?.sub) {
    return { ok: false, response: fail(401, 'No session. Sign in first.') }
  }
  if (claims.is_anonymous !== false) {
    return { ok: false, response: fail(403, 'Create your account first.', 'account_required') }
  }
  const uid = claims.sub

  const admin = createAdminClient()
  const [{ data: profile, error: profileError }, { data: squad, error: squadError }, { data: member, error: memberError }] =
    await Promise.all([
      admin.from('profiles').select('consent_at, age_confirmed_at, avatar_path').eq('id', uid).maybeSingle(),
      admin.from('squads').select('id').eq('id', squadId).maybeSingle(),
      admin.from('squad_members').select('squad_id').eq('squad_id', squadId).eq('profile_id', uid).maybeSingle(),
    ])
  if (profileError || squadError || memberError) {
    console.error('squad access: lookup failed', profileError?.code, squadError?.code, memberError?.code)
    return { ok: false, response: fail(500, 'Could not check your squad.') }
  }
  if (!profile?.consent_at || !profile.age_confirmed_at || !profile.avatar_path) {
    return { ok: false, response: fail(403, 'Create your account first.', 'account_required') }
  }
  if (!squad) {
    return { ok: false, response: fail(404, 'Squad not found.') }
  }
  if (!member) {
    return { ok: false, response: fail(403, 'You are not a member of this squad.', 'not_member') }
  }
  return { ok: true, uid, admin }
}

// Căile pozelor: doar serverul le face, din squad, fan și id-ul pozei.
export function snapPaths(squadId: string, uid: string, snapId: string) {
  const base = `${squadId}/${uid}/${snapId}`
  return { back: `${base}-back.jpg`, front: `${base}-front.jpg` }
}
