import { randomBytes } from 'node:crypto'

import { fail, NO_STORE } from '@/lib/db/access'
import { inviteProblem } from '@/lib/db/artist-auth'
import { ARTIST_NAME_MAX, ARTIST_NAME_MIN, ARTIST_NAME_RE, cleanText, isGenre } from '@/lib/db/artist-rules'
import { slugifyName } from '@/lib/db/handles'
import { createAdminClient } from '@/lib/supabase/admin'

// POST /api/artists (contracte.md, „Artiștii cu cont”): contul de artist.
// Primește { email, password, name, handle?, genre?, invite_code }. Face un cont nou
// (email și parolă, fără email trimis) și un artist NOU, legat de cont în
// artist_members. Un artist existent (INNA, artiștii reali, cei din seed) nu se
// poate revendica: numele și handle-ul nu pot fi ale lui sau o variantă a lor.
// Răspunde 201 { artist_id, handle }; după el, browserul face signInWithPassword.
// Erori: 403 signup_closed / invite_invalid, 400 invalid_body / invalid_email /
// weak_password / name_invalid / handle_invalid / invalid_genre, 409 name_reserved /
// name_taken / handle_taken / email_taken, 500.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MAX_EMAIL_LENGTH = 254
const MIN_PASSWORD_BYTES = 8
const MAX_PASSWORD_BYTES = 72 // limita bcrypt

const NAME_MESSAGES: Record<string, readonly [number, string]> = {
  name_invalid: [400, `The stage name needs ${ARTIST_NAME_MIN}–${ARTIST_NAME_MAX} characters: letters, numbers, spaces and . & ' ! -`],
  handle_invalid: [400, 'The @handle needs 5–24 characters: lowercase letters, numbers, dots and underscores.'],
  name_reserved: [409, 'That name is reserved.'],
  name_taken: [409, 'That name belongs to an artist already on kru.'],
  handle_taken: [409, 'That @handle is taken.'],
}

const nameFail = (reason: string) => {
  const [status, message] = NAME_MESSAGES[reason] ?? [409, 'That name is taken.']
  return fail(status, message, reason)
}

export async function POST(request: Request) {
  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  const { email: rawEmail, password, name: rawName, handle: rawHandle, genre: rawGenre, invite_code } = body as Record<string, unknown>

  // codul întâi: fără el nu aflăm nimic despre nume sau emailuri
  const invite = inviteProblem(invite_code)
  if (invite) return invite

  if (typeof rawEmail !== 'string' || typeof password !== 'string' || typeof rawName !== 'string') {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  if (rawHandle !== undefined && rawHandle !== null && typeof rawHandle !== 'string') {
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
  const name = cleanText(rawName)
  // doar litere latine (și diacriticele românești): un „ІNNA” cu I chirilic nu trece drept INNA
  if (name.length < ARTIST_NAME_MIN || name.length > ARTIST_NAME_MAX || !ARTIST_NAME_RE.test(name)) return nameFail('name_invalid')
  const handle = (typeof rawHandle === 'string' && rawHandle.trim() ? rawHandle.trim() : slugifyName(name)).toLowerCase()
  if (rawGenre !== undefined && rawGenre !== null && !isGenre(rawGenre)) {
    return fail(400, 'Pick a genre from the list.', 'invalid_genre')
  }
  const genre = isGenre(rawGenre) ? rawGenre : null

  const admin = createAdminClient()

  const { data: problem, error: problemError } = await admin.rpc('artist_name_problem', { p_name: name, p_handle: handle })
  if (problemError) {
    console.error('POST /api/artists: artist_name_problem failed', problemError.code)
    return fail(500, 'Could not create the artist account.')
  }
  // un nume luat sau rezervat contează mai mult decât un handle prea scurt („INNA” → „inna”): îl verificăm și cu un
  // handle de probă, valid, ca artistul să afle întâi că numele nu se poate
  if (problem === 'handle_invalid') {
    const { data: nameOnly } = await admin.rpc('artist_name_problem', { p_name: name, p_handle: `zq${randomBytes(5).toString('hex')}` })
    if (nameOnly && nameOnly !== 'handle_taken') return nameFail(nameOnly)
  }
  if (problem) return nameFail(problem)

  const { data: taken, error: takenError } = await admin.rpc('email_taken', { p_email: email })
  if (takenError) {
    console.error('POST /api/artists: email_taken failed', takenError.code)
    return fail(500, 'Could not create the artist account.')
  }
  if (taken) return fail(409, 'This email already has a kru account.', 'email_taken')

  // app_metadata.kru_artist (îl pune doar serverul): jwt_is_account() nu-l socotește cont de fan, deci fără
  // acord, vârstă și poză nu intră în squad-uri, chat sau follows (migrația artist_accounts_hardening)
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { kru_artist: true },
  })
  if (createError || !created.user) {
    if (createError?.code === 'email_exists' || createError?.status === 422) {
      return fail(409, 'This email already has a kru account.', 'email_taken')
    }
    console.error('POST /api/artists: createUser failed', createError?.status, createError?.code)
    return fail(500, 'Could not create the artist account.')
  }
  const uid = created.user.id

  const { data: artistId, error: artistError } = await admin.rpc('create_artist', {
    p_user_id: uid,
    p_name: name,
    p_handle: handle,
    // RPC-ul primește null pentru „fără gen”, chiar dacă tipurile generate cer string
    p_genre: genre as string,
  })
  if (artistError || !artistId) {
    // fără artist, contul n-are rost: îl ștergem, ca emailul să poată fi folosit din nou
    const { error: cleanupError } = await admin.auth.admin.deleteUser(uid)
    if (cleanupError) console.error('POST /api/artists: cleanup failed', cleanupError.status)
    if (artistError?.code === '23514' && artistError.message in NAME_MESSAGES) return nameFail(artistError.message)
    if (artistError?.code === '23505') return nameFail('handle_taken')
    console.error('POST /api/artists: create_artist failed', artistError?.code)
    return fail(500, 'Could not create the artist account.')
  }

  return Response.json({ artist_id: artistId, handle }, { status: 201, headers: NO_STORE })
}
