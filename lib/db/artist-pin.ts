import 'server-only'

import { timingSafeEqual } from 'node:crypto'

// PIN-ul de artist pentru butoanele dashboard-ului (contracte.md, API: POST
// /api/drops, /end și /memories/unlock). Dashboard-ul n-are login, iar linkul
// /artist e public: fără PIN, oricine îl deschide poate porni un DROP.
// - KRU_ARTIST_PIN nesetat pe server: rutele merg ca înainte, fără PIN.
// - KRU_ARTIST_PIN setat: cererea trebuie să aibă header-ul x-kru-artist-pin
//   cu aceeași valoare; altfel 401 { error, reason: 'artist_pin_required' }.
// PIN-ul stă doar pe server și în sesiunea dashboard-ului, niciodată în cod.

export const ARTIST_PIN_HEADER = 'x-kru-artist-pin'

export function artistPinProblem(request: Request): Response | null {
  const expected = process.env.KRU_ARTIST_PIN
  if (!expected) return null
  const given = Buffer.from(request.headers.get(ARTIST_PIN_HEADER) ?? '')
  const wanted = Buffer.from(expected)
  if (given.length === wanted.length && timingSafeEqual(given, wanted)) return null
  return Response.json(
    { error: 'Artist PIN required.', reason: 'artist_pin_required' },
    { status: 401, headers: { 'Cache-Control': 'private, no-store' } },
  )
}
