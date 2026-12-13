import 'server-only'

import { timingSafeEqual } from 'node:crypto'

import { fail } from '@/lib/db/access'
import { artistPinProblem } from '@/lib/db/artist-pin'
import { createClient } from '@/lib/supabase/server'

// Artiștii cu cont (contracte.md, „Artiștii cu cont”; migrația artist_accounts).
// - sessionArtist(): artistul pe care îl conduce contul din sesiune (artist_members),
//   sau null: fără sesiune, sesiune anonimă, cont de fan.
// - dropAccessProblem(): butoanele DROP ale dashboard-ului (POST /api/drops și /end)
//   merg pentru artistul serii (headliner-ul, billing 1, adică
//   drops.artist_id) sau, ca rezervă, cu PIN-ul comun (KRU_ARTIST_PIN; nesetat = ca
//   înainte, fără PIN). Demo-ul pentru juriu rămâne pe PIN.
// - inviteProblem(): codul de invitație pentru contul de artist (KRU_ARTIST_INVITE_CODE).
//   Fără variabila pe server (sau cu un cod sub 16 caractere), conturile de artist sunt
//   închise (403 signup_closed): altfel oricine ar putea pune seri în Discover.

export type SessionArtist = { uid: string; artistId: string }

export async function sessionArtist(): Promise<SessionArtist | null> {
  const supabase = await createClient()
  const { data, error } = await supabase.auth.getClaims()
  const claims = data?.claims
  if (error || !claims?.sub || claims.is_anonymous !== false) return null
  // RLS: contul își vede doar rândul lui din artist_members
  const { data: member, error: memberError } = await supabase
    .from('artist_members')
    .select('artist_id')
    .eq('user_id', claims.sub)
    .maybeSingle()
  if (memberError) {
    console.error('artist-auth: member lookup failed', memberError.code)
    return null
  }
  return member ? { uid: claims.sub, artistId: member.artist_id } : null
}

// null = poate apăsa; altfel răspunsul de eroare (401 artist_pin_required, ca până acum)
export async function dropAccessProblem(request: Request, artistId: string | null): Promise<Response | null> {
  if (artistId) {
    const me = await sessionArtist()
    if (me?.artistId === artistId) return null
  }
  return artistPinProblem(request)
}

// Codurile de recompensă se validează la stand (POST /api/redemptions/use): de un artist cu cont sau, dacă e
// setat KRU_ARTIST_PIN, de cine are PIN-ul. Fără PIN pe server, doar un cont de artist: nu e deschis oricui,
// ca butoanele DROP din demo, pentru că un cod folosit nu se mai poate folosi.
export async function staffProblem(request: Request): Promise<Response | null> {
  if (await sessionArtist()) return null
  if (process.env.KRU_ARTIST_PIN) return artistPinProblem(request)
  return fail(401, 'Sign in with your artist account to check codes.', 'staff_required')
}

// un cod scurt se poate ghici (ruta n-are limită de încercări): sub 16 caractere, conturile rămân închise
const MIN_INVITE_LENGTH = 16

export function inviteProblem(code: unknown): Response | null {
  const expected = process.env.KRU_ARTIST_INVITE_CODE
  if (!expected || expected.length < MIN_INVITE_LENGTH) {
    if (expected) console.error('artist-auth: KRU_ARTIST_INVITE_CODE is shorter than 16 characters, sign-up stays closed')
    return fail(403, 'Artist sign-up is closed.', 'signup_closed')
  }
  const given = Buffer.from(typeof code === 'string' ? code.trim() : '')
  const wanted = Buffer.from(expected)
  if (given.length === wanted.length && timingSafeEqual(given, wanted)) return null
  return fail(403, 'That invite code is not right.', 'invite_invalid')
}

// Ora din București (data și ora de pe afiș) → momentul în UTC, cu ora de vară inclusă.
// null dacă data sau ora nu sunt valide.
const BUCHAREST = new Intl.DateTimeFormat('en-US', {
  timeZone: 'Europe/Bucharest',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function bucharestOffsetMs(ts: number): number {
  const parts = BUCHAREST.formatToParts(ts)
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)?.value)
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) - ts
}

export function bucharestToUtc(date: string, time: string): Date | null {
  const d = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date)
  const t = /^(\d{2}):(\d{2})$/.exec(time)
  if (!d || !t) return null
  const [year, month, day, hour, minute] = [d[1], d[2], d[3], t[1], t[2]].map(Number)
  if (hour > 23 || minute > 59) return null
  const wall = Date.UTC(year, month - 1, day, hour, minute)
  const check = new Date(wall)
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) return null
  // de două ori: la schimbarea orei, prima estimare poate cădea pe cealaltă parte
  let utc = wall - bucharestOffsetMs(wall)
  utc = wall - bucharestOffsetMs(utc)
  return new Date(utc)
}
