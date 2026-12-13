import { connection } from 'next/server'

import { ageInBucharest } from '@/lib/db/age'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { isArtistAccount } from '@/lib/db/artist-rules'

// POST /api/me/photo (contracte.md, Fluxul DROP, pasul 9, și Ghid §6, ecranul 2)
// Primește { birth_date: 'YYYY-MM-DD', parental_consent: boolean,
//            accept_terms: true, photo_consent: true }.
// Fanul vine din sesiune (anonimă sau cont), niciodată din body.
// 1. Cele două bife de acord trebuie să fie true.
// 2. Vârsta se calculează pe server, cu data de azi din București. Sub 14 ani:
//    403 under_14. La 14–15 ani fără bifa părintelui: 403
//    parental_consent_required. În ambele cazuri nu se salvează nimic.
// 3. Se pun consent_at, age_confirmed_at și, la 14–15 ani, parental_consent_at.
// 4. Răspunsul e linkul de upload pentru avatars/{profile_id}.jpg (upsert, 2 ore):
//    201 { path, token }, apoi uploadToSignedUrl(path, token, blob,
//    { contentType: 'image/jpeg' }).
// Data nașterii nu se salvează, nu se loghează și nu ajunge în Postgres.
// Nu se loghează niciodată body-ul. Poza nu ajunge la niciun model AI (Art. 9.5).

const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
}

const MIN_AGE = 14
const PARENT_OK_BELOW = 16

function fail(status: number, error: string, reason?: string) {
  return Response.json(reason ? { error, reason } : { error }, { status, headers: NO_STORE })
}

export async function POST(request: Request) {
  await connection()

  const supabase = await createClient()
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
  const profileId = claimsData?.claims?.sub
  if (claimsError || !profileId) {
    return fail(401, 'No session. Join a squad first.')
  }
  // un cont de artist nu-și face profil de fan (vârsta, acordul, poza)
  if (isArtistAccount(claimsData.claims.app_metadata)) {
    return fail(403, 'Use your fan account for this.', 'artist_account')
  }

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  const { birth_date: birthDate, parental_consent: parentalConsent, accept_terms: acceptTerms, photo_consent: photoConsent } =
    body as Record<string, unknown>
  if (
    typeof birthDate !== 'string' ||
    (parentalConsent !== undefined && typeof parentalConsent !== 'boolean') ||
    (acceptTerms !== undefined && typeof acceptTerms !== 'boolean') ||
    (photoConsent !== undefined && typeof photoConsent !== 'boolean')
  ) {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }

  if (acceptTerms !== true || photoConsent !== true) {
    return fail(400, 'Accept the terms and the photo display first.', 'consent_required')
  }

  const age = ageInBucharest(birthDate)
  if (age === null) {
    return fail(400, 'birth_date must be a real date (YYYY-MM-DD).', 'invalid_birth_date')
  }
  if (age < MIN_AGE) {
    return fail(403, 'Accounts are not available.', 'under_14')
  }
  if (age < PARENT_OK_BELOW && parentalConsent !== true) {
    return fail(403, 'Ages 14 and 15 need a parent OK.', 'parental_consent_required')
  }

  const admin = createAdminClient()
  const nowIso = new Date().toISOString()

  // Un al doilea apel (refacerea pozei, sau un cont care își schimbă poza)
  // reîmprospătează datele și dă un link nou.
  const { data: updated, error: updateError } = await admin
    .from('profiles')
    .update({
      consent_at: nowIso,
      age_confirmed_at: nowIso,
      parental_consent_at: age < PARENT_OK_BELOW ? nowIso : null,
    })
    .eq('id', profileId)
    .select('id')
  if (updateError) {
    console.error('POST /api/me/photo: profile update failed', updateError.code)
    return fail(500, 'Could not prepare the photo upload.')
  }
  if (updated.length === 0) {
    return fail(409, 'Join a squad first.', 'no_profile')
  }

  const { data: signed, error: signError } = await admin.storage
    .from('avatars')
    .createSignedUploadUrl(`${profileId}.jpg`, { upsert: true })
  if (signError) {
    console.error('POST /api/me/photo: signed upload URL failed', signError.message)
    return fail(500, 'Could not prepare the photo upload.')
  }

  return Response.json({ path: signed.path, token: signed.token }, { status: 201, headers: NO_STORE })
}
