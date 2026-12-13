import { connection } from 'next/server'

import { handleProblem } from '@/lib/db/handles'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { isArtistAccount } from '@/lib/db/artist-rules'

// Fișierul are GET, PATCH (descrise lângă funcțiile lor) și DELETE /api/me.
//
// DELETE /api/me (contracte.md, tabelul API, și Ghid §6, „Ștergerea”)
// Primește { confirm: true }. Șterge fanul din sesiune, anonim sau cu cont:
//   200 { deleted: true, clips_removed, photo_removed, snaps_removed, montages_kept }
// Ordinea contează: căile clipurilor se citesc ÎNAINTE ca ștergerea userului să
// șteargă în cascadă singurele rânduri care le conțin.
// 1. Clipurile fanului din drop-clips (și ambele extensii pe fiecare drop: un
//    retry cu altă extensie lasă un fișier nelistat).
// 2. Poza din avatars (și dacă avatar_path e null: poate rămâne de la un flux
//    neterminat), pozele din squad (squad-snaps) și pozele pentru prieteni
//    (friend-snaps), publicate sau doar urcate.
// 3. Userul din Auth, hard delete. Cascada: profiles, squad_members, event_fans,
//    messages, drop_clips, memories, squad_snaps, friendships, friend_snaps.
// 4. Cookie-urile de sesiune se șterg în același răspuns.
// O eroare la 1 sau 2 oprește totul înainte de user, deci un retry e sigur.
// Montajele publice din drop-edits rămân: sunt rezultatul tuturor fanilor din
// drop (montages_kept = câte clipuri de-ale fanului erau în montaje).
// Niciodată SQL pe storage.objects și fără after(): ștergerea se face în request.

const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
}

const REMOVE_CHUNK = 1000
const PHOTO_EXPIRES_IN = 600

function fail(status: number, error: string, reason?: string) {
  return Response.json(reason ? { error, reason } : { error }, { status, headers: NO_STORE })
}

// GET /api/me (contracte.md, tabelul API, și Ghid §6, „Pe alt telefon”)
// Profilul fanului din sesiune, ca telefonul să-și refacă kru.profile după
// signInWithPassword pe alt telefon:
//   200 { profile_id, handle, full_name, avatar_color, is_anonymous, has_account,
//         photo_url, photo_expires_in: 600,
//         squads: [{ squad_id, event_id, squad_name, artist_name, joined_at }],
//         solo_events: [{ event_id, event_name, joined_at }] }
// squads și solo_events sunt cele mai noi primele. photo_url e poza lui, link
// semnat de 10 minute, doar dacă are cont complet. Emailul nu se întoarce
// niciodată. Fără cache.
export async function GET() {
  await connection()

  const supabase = await createClient()
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
  const claims = claimsData?.claims
  if (claimsError || !claims?.sub) {
    return fail(401, 'No session. Join a squad first.')
  }

  const admin = createAdminClient()
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select(
      'id, handle, full_name, avatar_color, consent_at, age_confirmed_at, avatar_path, squad_members(joined_at, squads(id, name, event_id, artists(name))), event_fans(event_id, joined_at, events(name))',
    )
    .eq('id', claims.sub)
    .maybeSingle()
  if (profileError) {
    console.error('GET /api/me: profile lookup failed', profileError.code)
    return fail(500, 'Could not load your profile.')
  }
  if (!profile) {
    return fail(404, 'Join a squad first.', 'no_profile')
  }

  const isAnonymous = claims.is_anonymous !== false
  // un cont de artist nu e cont de fan, chiar cu profil
  const hasAccount = !isAnonymous && !isArtistAccount(claims.app_metadata) && Boolean(profile.consent_at && profile.age_confirmed_at && profile.avatar_path)

  let photoUrl: string | null = null
  if (hasAccount && profile.avatar_path) {
    const { data: signed, error: signError } = await admin.storage
      .from('avatars')
      .createSignedUrl(profile.avatar_path, PHOTO_EXPIRES_IN)
    if (signError) {
      console.error('GET /api/me: signing failed', signError.message)
    } else {
      photoUrl = signed.signedUrl
    }
  }

  const newestFirst = (a: { joined_at: string }, b: { joined_at: string }) =>
    Date.parse(b.joined_at) - Date.parse(a.joined_at)

  const squads = profile.squad_members
    .filter((row) => row.squads !== null)
    .sort(newestFirst)
    .map((row) => ({
      squad_id: row.squads!.id,
      event_id: row.squads!.event_id,
      squad_name: row.squads!.name,
      artist_name: row.squads!.artists?.name ?? null,
      joined_at: row.joined_at,
    }))

  const soloEvents = profile.event_fans.sort(newestFirst).map((row) => ({
    event_id: row.event_id,
    event_name: row.events?.name ?? null,
    joined_at: row.joined_at,
  }))

  return Response.json(
    {
      profile_id: profile.id,
      handle: profile.handle,
      full_name: profile.full_name,
      avatar_color: profile.avatar_color,
      is_anonymous: isAnonymous,
      has_account: hasAccount,
      photo_url: photoUrl,
      photo_expires_in: PHOTO_EXPIRES_IN,
      squads,
      solo_events: soloEvents,
    },
    { status: 200, headers: NO_STORE },
  )
}

// PATCH /api/me (contracte.md, Ghid §13): îți schimbi numele real și/sau
// @username-ul. Merge și cu sesiunea anonimă de la pasul de cont.
// Primește { full_name?: string, handle?: string }.
//   200 { profile_id, handle, full_name }.
//   400 (`invalid_body`, `full_name_invalid`: 1–40 de caractere,
//   `handle_invalid`: 3–24 caractere, litere mici, cifre, punct, underscore,
//   `handle_reserved`), 409 `handle_taken`, 409 `no_profile`, 401.
// Numele real îl citește și îl scrie doar serverul (dat personal).
export async function PATCH(request: Request) {
  await connection()

  const supabase = await createClient()
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
  const uid = claimsData?.claims?.sub
  if (claimsError || !uid) {
    return fail(401, 'No session. Sign in first.')
  }

  let body: Record<string, unknown>
  try {
    const parsed: unknown = await request.json()
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) throw new Error('shape')
    body = parsed as Record<string, unknown>
  } catch {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }

  const update: { full_name?: string; handle?: string } = {}
  if (body.full_name !== undefined) {
    if (typeof body.full_name !== 'string') return fail(400, 'full_name must be a string.', 'invalid_body')
    const fullName = body.full_name.trim().replace(/\s+/g, ' ')
    if (fullName.length < 1 || fullName.length > 40) {
      return fail(400, 'Your name needs 1 to 40 characters.', 'full_name_invalid')
    }
    update.full_name = fullName
  }
  const admin = createAdminClient()
  if (body.handle !== undefined) {
    if (typeof body.handle !== 'string') return fail(400, 'handle must be a string.', 'invalid_body')
    const handle = body.handle.trim().toLowerCase()
    const problem = await handleProblem(admin, handle, uid)
    if (problem === 'handle_taken') return fail(409, 'This username is taken.', problem)
    if (problem === 'handle_reserved') return fail(400, 'This username is reserved.', problem)
    if (problem === 'handle_invalid') {
      return fail(400, 'Use 3 to 24 lowercase letters, digits, dots or underscores.', problem)
    }
    update.handle = handle
  }
  if (Object.keys(update).length === 0) return fail(400, 'Send full_name or handle.', 'invalid_body')

  const { data, error } = await admin
    .from('profiles')
    .update(update)
    .eq('id', uid)
    .select('id, handle, full_name')
  if (error) {
    // Indexul unic pe username: cineva l-a luat între timp.
    if (error.code === '23505') return fail(409, 'This username is taken.', 'handle_taken')
    console.error('PATCH /api/me: update failed', error.code)
    return fail(500, 'Could not save your profile.')
  }
  if (data.length === 0) return fail(409, 'Create your profile first.', 'no_profile')

  return Response.json(
    { profile_id: data[0].id, handle: data[0].handle, full_name: data[0].full_name },
    { status: 200, headers: NO_STORE },
  )
}

export async function DELETE(request: Request) {
  await connection()

  // getUser() întreabă Auth: un user șters sau o sesiune închisă dau 401.
  const supabase = await createClient()
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser()
  if (userError || !user) {
    return fail(401, 'No session.')
  }
  const uid = user.id

  let body: unknown = null
  try {
    body = await request.json()
  } catch {
    body = null
  }
  if (typeof body !== 'object' || body === null || (body as Record<string, unknown>).confirm !== true) {
    return fail(400, 'Send { confirm: true } to delete your account.', 'confirm_required')
  }

  const admin = createAdminClient()

  // 1. Clipurile: căile întâi, din rânduri.
  const { data: clips, error: clipsError } = await admin
    .from('drop_clips')
    .select('drop_id, storage_path, used_in_edit')
    .eq('profile_id', uid)
  if (clipsError) {
    console.error('DELETE /api/me: clip lookup failed', clipsError.code)
    return fail(500, 'Could not delete your files. Nothing else was deleted; try again.')
  }
  const montagesKept = clips.filter((clip) => clip.used_in_edit).length

  const clipPaths = new Set<string>()
  for (const clip of clips) {
    clipPaths.add(clip.storage_path)
    clipPaths.add(`${clip.drop_id}/${uid}.webm`)
    clipPaths.add(`${clip.drop_id}/${uid}.mp4`)
  }
  const allClipPaths = [...clipPaths]
  let clipsRemoved = 0
  for (let start = 0; start < allClipPaths.length; start += REMOVE_CHUNK) {
    const { data: removed, error: removeError } = await admin.storage
      .from('drop-clips')
      .remove(allClipPaths.slice(start, start + REMOVE_CHUNK))
    if (removeError) {
      console.error('DELETE /api/me: clip removal failed', removeError.message)
      return fail(500, 'Could not delete your files. Nothing else was deleted; try again.')
    }
    clipsRemoved += removed.length
  }

  // 2. Poza.
  const { data: photoRemoved, error: photoError } = await admin.storage.from('avatars').remove([`${uid}.jpg`])
  if (photoError) {
    console.error('DELETE /api/me: photo removal failed', photoError.message)
    return fail(500, 'Could not delete your files. Nothing else was deleted; try again.')
  }

  // 2b. Pozele din squad (squad-snaps), publicate sau doar urcate: căile din
  // rânduri, plus tot ce e în folderul fanului din FIECARE squad, nu doar din cele
  // în care e acum. O poză urcată, dar nepublicată, într-un squad din care fanul a
  // ieșit nu are rând și nici membership, dar fișierul e tot al lui.
  const [{ data: snapRows, error: snapsError }, { data: allSquads, error: squadsError }] = await Promise.all([
    admin.from('squad_snaps').select('squad_id, back_path, front_path').eq('profile_id', uid),
    admin.from('squads').select('id'),
  ])
  if (snapsError || squadsError) {
    console.error('DELETE /api/me: snap lookup failed', snapsError?.code, squadsError?.code)
    return fail(500, 'Could not delete your files. Nothing else was deleted; try again.')
  }
  const snapFiles = new Set<string>()
  for (const snap of snapRows) {
    snapFiles.add(snap.back_path)
    if (snap.front_path) snapFiles.add(snap.front_path)
  }
  const snapSquads = new Set([...snapRows.map((snap) => snap.squad_id), ...allSquads.map((squad) => squad.id)])
  for (const squadId of snapSquads) {
    const { data: files, error: listError } = await admin.storage
      .from('squad-snaps')
      .list(`${squadId}/${uid}`, { limit: REMOVE_CHUNK })
    if (listError) {
      console.error('DELETE /api/me: snap listing failed', listError.message)
      return fail(500, 'Could not delete your files. Nothing else was deleted; try again.')
    }
    for (const file of files) snapFiles.add(`${squadId}/${uid}/${file.name}`)
  }
  const allSnapFiles = [...snapFiles]
  let snapsRemoved = 0
  for (let start = 0; start < allSnapFiles.length; start += REMOVE_CHUNK) {
    const { data: removed, error: removeError } = await admin.storage
      .from('squad-snaps')
      .remove(allSnapFiles.slice(start, start + REMOVE_CHUNK))
    if (removeError) {
      console.error('DELETE /api/me: snap removal failed', removeError.message)
      return fail(500, 'Could not delete your files. Nothing else was deleted; try again.')
    }
    snapsRemoved += removed.length
  }

  // 2c. Pozele pentru prieteni (friend-snaps): tot folderul fanului.
  const { data: friendFiles, error: friendListError } = await admin.storage
    .from('friend-snaps')
    .list(uid, { limit: REMOVE_CHUNK })
  if (friendListError) {
    console.error('DELETE /api/me: friend snap listing failed', friendListError.message)
    return fail(500, 'Could not delete your files. Nothing else was deleted; try again.')
  }
  if (friendFiles.length > 0) {
    const { data: removed, error: removeError } = await admin.storage
      .from('friend-snaps')
      .remove(friendFiles.map((file) => `${uid}/${file.name}`))
    if (removeError) {
      console.error('DELETE /api/me: friend snap removal failed', removeError.message)
      return fail(500, 'Could not delete your files. Nothing else was deleted; try again.')
    }
    snapsRemoved += removed.length
  }

  // 3. Userul (hard delete: un soft delete n-ar șterge nimic în cascadă).
  const { error: deleteError } = await admin.auth.admin.deleteUser(uid)
  if (deleteError && deleteError.code !== 'user_not_found' && deleteError.status !== 404) {
    console.error('DELETE /api/me: deleteUser failed', deleteError.status, deleteError.code)
    return fail(500, 'Your files were deleted, but the account was not. Try again.')
  }

  // 4. Cookie-urile. Auth răspunde cu eroare pentru un user șters; auth-js scoate
  // oricum sesiunea locală, iar clientul de server scrie cookie-urile expirate.
  try {
    await supabase.auth.signOut({ scope: 'local' })
  } catch {
    // Userul e deja șters; cookie-urile le scoate și telefonul, cu signOut local.
  }

  return Response.json(
    {
      deleted: true,
      clips_removed: clipsRemoved,
      photo_removed: photoRemoved.length > 0,
      snaps_removed: snapsRemoved,
      montages_kept: montagesKept,
    },
    { status: 200, headers: NO_STORE },
  )
}
