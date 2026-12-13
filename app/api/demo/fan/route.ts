import { randomBytes } from 'node:crypto'

import { fail, NO_STORE } from '@/lib/db/access'
import { GUEST_AVATAR_JPEG } from '@/lib/db/guest-avatar'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// POST /api/demo/fan (contracte.md, §18): contul demo pentru jurizare, fără formular.
// Cerut de Andrei (13 dec, 07:45): juriul are multe proiecte și n-are timp de pașii contului.
// Doar cu KRU_DEMO_FANS=1 pe server; altfel 404, iar aplicația trimite fanul la /account, ca până acum.
//
// Face un cont adevărat, cu id-ul lui, ca regulile din bază (cont obligatoriu) să rămână neschimbate:
// - userul: email inventat, parolă aleatoare, app_metadata.kru_demo = true (după eveniment se șterg toți);
// - profilul: handle `guest.xxxx`, iar coloanele contului le pune serverul (consent_at, age_confirmed_at,
//   avatar_path), pentru că un cont demo n-are acord, vârstă sau selfie de dat: poza lui e logo-ul kru;
// - cel mult DEMO_CAP conturi demo, ca nimeni să nu poată face mii;
// - DEMO_POINTS puncte de start (profiles.demo_points, migrația demo_points), ca juratul să poată
//   revendica o recompensă fără să filmeze întâi (§16).
// Răspunde 201 { profile_id, handle, email, password }; browserul face imediat signInWithPassword.
// 200 { already: true } dacă sesiunea e deja un cont. Erori: 404 demo_off, 429 demo_full, 500.

const DEMO_CAP = 300
const HANDLE_TRIES = 5
const DEMO_POINTS = 100

export async function POST() {
  if (process.env.KRU_DEMO_FANS !== '1') {
    return fail(404, 'Demo accounts are off.', 'demo_off')
  }

  // o sesiune de cont (fan sau artist) nu primește încă un cont
  const supabase = await createClient()
  const { data: claimsData } = await supabase.auth.getClaims()
  if (claimsData?.claims?.sub && claimsData.claims.is_anonymous === false) {
    return Response.json({ already: true }, { status: 200, headers: NO_STORE })
  }

  const admin = createAdminClient()

  const { count, error: countError } = await admin
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .like('handle', 'guest.%')
  if (countError) {
    console.error('POST /api/demo/fan: count failed', countError.code)
    return fail(500, 'Could not start the demo.')
  }
  if ((count ?? 0) >= DEMO_CAP) {
    return fail(429, 'The demo is full. Make your own account.', 'demo_full')
  }

  const tag = randomBytes(6).toString('hex')
  const email = `guest-${tag}@example.com`
  const password = randomBytes(18).toString('base64url')
  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    app_metadata: { kru_demo: true },
  })
  if (createError || !created.user) {
    console.error('POST /api/demo/fan: createUser failed', createError?.status, createError?.code)
    return fail(500, 'Could not start the demo.')
  }
  const uid = created.user.id
  const avatarPath = `${uid}.jpg`

  const cleanup = async () => {
    await admin.storage.from('avatars').remove([avatarPath])
    const { error } = await admin.auth.admin.deleteUser(uid)
    if (error) console.error('POST /api/demo/fan: cleanup failed', error.status)
  }

  const { error: uploadError } = await admin.storage
    .from('avatars')
    .upload(avatarPath, GUEST_AVATAR_JPEG, { contentType: 'image/jpeg', upsert: true })
  if (uploadError) {
    console.error('POST /api/demo/fan: avatar upload failed', uploadError.message)
    await cleanup()
    return fail(500, 'Could not start the demo.')
  }

  // handle-ul: guest. + 4 cifre hex; la un nume luat (23505) sau refuzat de trigger (23514), altul
  const now = new Date().toISOString()
  for (let i = 0; i < HANDLE_TRIES; i++) {
    const handle = `guest.${randomBytes(2).toString('hex')}`
    const { error } = await admin.from('profiles').insert({
      id: uid,
      handle,
      display_name: handle,
      consent_at: now,
      age_confirmed_at: now,
      avatar_path: avatarPath,
      demo_points: DEMO_POINTS,
    })
    if (!error) {
      return Response.json({ profile_id: uid, handle, email, password }, { status: 201, headers: NO_STORE })
    }
    if (error.code !== '23505' && error.code !== '23514') {
      console.error('POST /api/demo/fan: profile insert failed', error.code)
      break
    }
  }
  await cleanup()
  return fail(500, 'Could not start the demo.')
}
