import 'server-only'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { isArtistAccount } from '@/lib/db/artist-rules'

// Verificările comune pentru rutele care cer cont (contracte.md, Ghid §11–§12).
// requireAccount(): fanul din sesiune are cont complet.
// - fără sesiune: 401;
// - sesiune anonimă sau cont incomplet (fără acord, vârstă sau poză): 403
//   { reason: 'account_required' }.
// accountMemberOf(squadId): în plus, squad-ul există (altfel 404) și fanul e
// membru în el (altfel 403 { reason: 'not_member' }).
// Doar în rutele API (folosește cheia secretă).

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
}

export const PHOTO_EXPIRES_IN = 600

export function fail(status: number, error: string, reason?: string) {
  return Response.json(reason ? { error, reason } : { error }, { status, headers: NO_STORE })
}

export type Admin = ReturnType<typeof createAdminClient>

export type Access = { ok: true; uid: string; admin: Admin } | { ok: false; response: Response }

export async function requireAccount(): Promise<Access> {
  const supabase = await createClient()
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
  const claims = claimsData?.claims
  if (claimsError || !claims?.sub) {
    return { ok: false, response: fail(401, 'No session. Sign in first.') }
  }
  if (claims.is_anonymous !== false) {
    return { ok: false, response: fail(403, 'Create your account first.', 'account_required') }
  }
  // un cont de artist nu e cont de fan, chiar dacă și-a făcut un profil
  if (isArtistAccount(claims.app_metadata)) {
    return { ok: false, response: fail(403, 'Use your fan account for this.', 'artist_account') }
  }
  const uid = claims.sub

  const admin = createAdminClient()
  const { data: profile, error } = await admin
    .from('profiles')
    .select('consent_at, age_confirmed_at, avatar_path')
    .eq('id', uid)
    .maybeSingle()
  if (error) {
    console.error('access: profile lookup failed', error.code)
    return { ok: false, response: fail(500, 'Could not check your account.') }
  }
  if (!profile?.consent_at || !profile.age_confirmed_at || !profile.avatar_path) {
    return { ok: false, response: fail(403, 'Create your account first.', 'account_required') }
  }
  return { ok: true, uid, admin }
}

export async function accountMemberOf(squadId: string): Promise<Access> {
  if (!UUID_RE.test(squadId)) {
    return { ok: false, response: fail(400, 'Squad id must be a uuid.') }
  }
  const access = await requireAccount()
  if (!access.ok) return access
  const { uid, admin } = access

  const [{ data: squad, error: squadError }, { data: member, error: memberError }] = await Promise.all([
    admin.from('squads').select('id').eq('id', squadId).maybeSingle(),
    admin.from('squad_members').select('squad_id').eq('squad_id', squadId).eq('profile_id', uid).maybeSingle(),
  ])
  if (squadError || memberError) {
    console.error('access: squad lookup failed', squadError?.code, memberError?.code)
    return { ok: false, response: fail(500, 'Could not check your squad.') }
  }
  if (!squad) {
    return { ok: false, response: fail(404, 'Squad not found.') }
  }
  if (!member) {
    return { ok: false, response: fail(403, 'You are not a member of this squad.', 'not_member') }
  }
  return access
}

// Căile pozelor din squad: doar serverul le face, din squad, fan și id-ul pozei.
export function snapPaths(squadId: string, uid: string, snapId: string) {
  const base = `${squadId}/${uid}/${snapId}`
  return { back: `${base}-back.jpg`, front: `${base}-front.jpg` }
}

// Căile pozelor pentru prieteni: din fan și id-ul pozei.
export function friendSnapPaths(uid: string, snapId: string) {
  const base = `${uid}/${snapId}`
  return { back: `${base}-back.jpg`, front: `${base}-front.jpg` }
}

// Linkuri semnate de 10 minute pentru căi scrise de server. O cale care nu se
// poate semna (fișier lipsă) nu apare în rezultat.
export async function signPaths(admin: Admin, bucket: string, paths: string[]): Promise<Map<string, string>> {
  const urls = new Map<string, string>()
  const unique = [...new Set(paths)]
  if (unique.length === 0) return urls
  const { data, error } = await admin.storage.from(bucket).createSignedUrls(unique, PHOTO_EXPIRES_IN)
  if (error) {
    console.error('access: signing failed', bucket, error.message)
    return urls
  }
  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) urls.set(item.path, item.signedUrl)
  }
  return urls
}
