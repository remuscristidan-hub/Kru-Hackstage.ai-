import { fail, NO_STORE } from '@/lib/db/access'
import { staffProblem } from '@/lib/db/artist-auth'
import { createAdminClient } from '@/lib/supabase/admin'

// POST /api/redemptions/use (contracte.md, „Recompensele pe puncte”): la stand, codul fanului se folosește o dată.
// Primește { code } (fără să conteze literele mari). Doar un cont de artist sau, cu KRU_ARTIST_PIN pe server,
// header-ul x-kru-artist-pin: altfel 401 staff_required / artist_pin_required.
// 200 { code, reward, used_at }; 400 invalid_body, 404 code_not_found, 409 already_used.

const CODE_RE = /^KRU-[A-Z0-9]{4}-[A-Z0-9]{4}$/

export async function POST(request: Request) {
  const staff = await staffProblem(request)
  if (staff) return staff

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  const raw = (body as { code?: unknown } | null)?.code
  const code = typeof raw === 'string' ? raw.trim().toUpperCase() : ''
  if (!CODE_RE.test(code)) return fail(400, 'Codes look like KRU-XXXX-XXXX.', 'invalid_body')

  const admin = createAdminClient()
  const { data, error } = await admin.rpc('use_redemption', { p_code: code }).single()
  if (error) {
    if (error.code === 'P0002') return fail(404, 'No reward with this code.', 'code_not_found')
    if (error.code === '23514' && error.message === 'already_used') return fail(409, 'This code was already used.', 'already_used')
    console.error('POST /api/redemptions/use: use_redemption failed', error.code, error.message)
    return fail(500, 'Could not check the code.')
  }
  return Response.json({ code: data.redemption_code, reward: data.reward_title, used_at: data.used_at }, { headers: NO_STORE })
}
