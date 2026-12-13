import { connection } from 'next/server'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { isArtistAccount } from '@/lib/db/artist-rules'

// POST /api/me/account (contracte.md, Fluxul DROP, pasul 9, și Ghid §6, ecranul 4)
// Primește { email, password }. Face din sesiunea anonimă a fanului un cont, cu
// același auth.uid() și același profile_id. Fanul vine din sesiune, nu din body.
//   201 { profile_id, has_account: true }: contul s-a făcut acum.
//   200 { profile_id, has_account: true }: era deja cont (body-ul se ignoră).
// Înainte: acordul și vârsta (POST /api/me/photo) și poza în avatars/{id}.jpg.
// Contul se face cu Admin API: updateUserById(uid, { email, password,
// email_confirm: true }). Nu pleacă niciun email. Pasul ăsta e ULTIMUL, pentru că
// închide TOATE sesiunile fanului, inclusiv pe cea anonimă de pe telefon: după
// 201 sau 200, telefonul face imediat signInWithPassword({ email, password }).
// Nu se loghează niciodată emailul, parola sau body-ul: doar codurile de eroare.

const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_EMAIL_LENGTH = 254
const MIN_PASSWORD_BYTES = 8
const MAX_PASSWORD_BYTES = 72 // limita bcrypt

function fail(status: number, error: string, reason?: string) {
  return Response.json(reason ? { error, reason } : { error }, { status, headers: NO_STORE })
}

function done(status: 200 | 201, profileId: string) {
  return Response.json({ profile_id: profileId, has_account: true }, { status, headers: NO_STORE })
}

const EMAIL_TAKEN = ['This email already has a kru account. Sign in instead.', 'email_taken'] as const

export async function POST(request: Request) {
  await connection()

  // getUser() întreabă Auth: is_anonymous e proaspăt, iar un user șters sau o
  // sesiune închisă dau 401.
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    return fail(401, 'No session. Join a squad first.')
  }
  const uid = user.id
  const isAnonymous = user.is_anonymous === true
  // un cont de artist nu devine cont de fan
  if (isArtistAccount(user.app_metadata)) {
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
  const { email: rawEmail, password } = body as Record<string, unknown>
  if (typeof rawEmail !== 'string' || typeof password !== 'string') {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  const email = rawEmail.trim().toLowerCase()
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_RE.test(email)) {
    return fail(400, 'Enter a valid email address.', 'invalid_email')
  }
  const passwordBytes = new TextEncoder().encode(password).length
  if (passwordBytes < MIN_PASSWORD_BYTES || passwordBytes > MAX_PASSWORD_BYTES) {
    return fail(400, 'The password needs 8 to 72 characters.', 'weak_password')
  }

  const admin = createAdminClient()

  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('consent_at, age_confirmed_at, avatar_path')
    .eq('id', uid)
    .maybeSingle()
  if (profileError) {
    console.error('POST /api/me/account: profile lookup failed', profileError.code)
    return fail(500, 'Could not create the account.')
  }
  if (!profile) {
    return fail(409, 'Join a squad first.', 'no_profile')
  }
  if (!profile.consent_at || !profile.age_confirmed_at) {
    return fail(409, 'Confirm your age first.', 'age_required')
  }
  if (!isAnonymous && profile.avatar_path) {
    return done(200, uid)
  }

  // exists() întoarce { data: false } când fișierul lipsește și aruncă la orice
  // altă eroare.
  const photoPath = `${uid}.jpg`
  let photoExists: boolean
  try {
    const { data } = await admin.storage.from('avatars').exists(photoPath)
    photoExists = data === true
  } catch (error) {
    console.error('POST /api/me/account: photo check failed', (error as { status?: number })?.status)
    return fail(500, 'Could not create the account.')
  }
  if (!photoExists) {
    return fail(409, 'Take your photo first.', 'photo_missing')
  }

  // updateUserById nu verifică dacă emailul e deja folosit.
  if (isAnonymous) {
    const { data: taken, error: takenError } = await admin.rpc('email_taken', { p_email: email })
    if (takenError) {
      console.error('POST /api/me/account: email_taken failed', takenError.code)
      return fail(500, 'Could not create the account.')
    }
    if (taken) {
      return fail(409, ...EMAIL_TAKEN)
    }
  }

  // Check-ul din bază fixează calea pe {id}.jpg și cere vârsta și acordul.
  const { error: pathError } = await admin.from('profiles').update({ avatar_path: photoPath }).eq('id', uid)
  if (pathError) {
    console.error('POST /api/me/account: avatar_path update failed', pathError.code)
    return fail(500, 'Could not create the account.')
  }

  // Fanul era deja cont (fără poză încă): gata, fără conversie.
  if (!isAnonymous) {
    return done(201, uid)
  }

  // ULTIMUL pas: închide toate sesiunile fanului. După el nu mai poate pica nimic.
  const { data: converted, error: convertError } = await admin.auth.admin.updateUserById(uid, {
    email,
    password,
    email_confirm: true,
  })
  if (convertError) {
    console.error('POST /api/me/account: updateUserById failed', convertError.status, convertError.code)
    // Fanul a rămas anonim: scoatem poza din profil (best effort).
    const { error: resetError } = await admin.from('profiles').update({ avatar_path: null }).eq('id', uid)
    if (resetError) console.error('POST /api/me/account: avatar_path reset failed', resetError.code)

    if (convertError.code === 'weak_password') {
      return fail(400, 'The password is too weak.', 'weak_password')
    }
    if (convertError.code === 'email_address_invalid' || convertError.code === 'validation_failed') {
      return fail(400, 'Enter a valid email address.', 'invalid_email')
    }
    if (convertError.code === 'email_exists') {
      return fail(409, ...EMAIL_TAKEN)
    }
    // Indexul unic pe email apare ca 500 „Error updating user”.
    const { data: takenNow } = await admin.rpc('email_taken', { p_email: email })
    if (takenNow === true) {
      return fail(409, ...EMAIL_TAKEN)
    }
    return fail(500, 'Could not create the account.')
  }
  if (converted.user?.is_anonymous !== false) {
    console.error('POST /api/me/account: user is still anonymous after updateUserById')
    return fail(500, 'Could not create the account.', 'conversion_failed')
  }

  return done(201, uid)
}
