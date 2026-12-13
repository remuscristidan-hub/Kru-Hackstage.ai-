import { fail, NO_STORE } from '@/lib/db/access'
import { bucharestToUtc, sessionArtist } from '@/lib/db/artist-auth'
import {
  BLURB_MAX,
  cleanText,
  NIGHT_TEXT_RE,
  isNightKind,
  NIGHT_HOURS,
  NIGHT_NAME_MAX,
  NIGHT_NAME_MIN,
  VENUE_MAX,
  VENUE_MIN,
} from '@/lib/db/artist-rules'
import { cityByName } from '@/lib/db/cities'
import { createAdminClient } from '@/lib/supabase/admin'

// POST /api/events (contracte.md, „Artiștii cu cont”): artistul își pune seara.
// Primește { name, venue, city, date: 'YYYY-MM-DD', time: 'HH:MM', kind?, blurb? }, cu data
// și ora din București. Orașul e din lista lib/db/cities.ts, care dă și punctul de pe hartă.
// Seara intră în Discover (featured: false, fără afiș), cu artistul ca headliner (billing 1),
// genul artistului ca gen al serii și created_by = contul (badge-ul „New”). Ține 5 ore.
// Doar cu cont de artist: 401 artist_required. 201 { event_id }.
// Erori: 400 invalid_body / name_invalid / venue_invalid / city_invalid / invalid_date /
// kind_invalid / blurb_invalid / text_invalid (litere care nu sunt latine) / mentions_artist
// (numele, locul sau descrierea pomenesc alt artist), 409 too_many_nights (10 seri viitoare), 500.

export async function POST(request: Request) {
  const me = await sessionArtist()
  if (!me) return fail(401, 'Sign in with your artist account.', 'artist_required')

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  const { name: rawName, venue: rawVenue, city: rawCity, date, time, kind: rawKind, blurb: rawBlurb } = body as Record<string, unknown>
  if (typeof rawName !== 'string' || typeof rawVenue !== 'string' || typeof date !== 'string' || typeof time !== 'string') {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }

  const name = cleanText(rawName)
  if (name.length < NIGHT_NAME_MIN || name.length > NIGHT_NAME_MAX) {
    return fail(400, `The night's name needs ${NIGHT_NAME_MIN}–${NIGHT_NAME_MAX} characters.`, 'name_invalid')
  }
  const venue = cleanText(rawVenue)
  if (venue.length < VENUE_MIN || venue.length > VENUE_MAX) {
    return fail(400, `The venue needs ${VENUE_MIN}–${VENUE_MAX} characters.`, 'venue_invalid')
  }
  const city = cityByName(rawCity)
  if (!city) return fail(400, 'Pick a city from the list.', 'city_invalid')
  const kind = rawKind === undefined ? 'concert' : rawKind
  if (!isNightKind(kind)) return fail(400, 'Pick concert, club or festival.', 'kind_invalid')
  let blurb: string | null = null
  if (rawBlurb !== undefined && rawBlurb !== null) {
    if (typeof rawBlurb !== 'string') return fail(400, 'Body must be valid JSON.', 'invalid_body')
    blurb = cleanText(rawBlurb) || null
    if (blurb && blurb.length > BLURB_MAX) return fail(400, `Keep the line under ${BLURB_MAX} characters.`, 'blurb_invalid')
  }

  // literele chirilice sau grecești (care arată ca latinele) nu trec; baza verifică la fel și dacă textul pomenește alt artist
  if (!NIGHT_TEXT_RE.test(name) || !NIGHT_TEXT_RE.test(venue) || (blurb && !NIGHT_TEXT_RE.test(blurb))) {
    return fail(400, 'Use letters, numbers and the usual punctuation.', 'text_invalid')
  }

  const startsAt = bucharestToUtc(date, time)
  const now = Date.now()
  // cel puțin o oră de acum, ca fanii să aibă timp să-și facă squad-ul; cel mult 2 ani
  if (!startsAt || startsAt.getTime() < now + 60 * 60_000 || startsAt.getTime() > now + 2 * 365 * 24 * 60 * 60_000) {
    return fail(400, 'Pick a date and time from the next two years, at least an hour from now.', 'invalid_date')
  }
  const endsAt = new Date(startsAt.getTime() + NIGHT_HOURS * 60 * 60_000)

  const admin = createAdminClient()
  const { data: artist, error: artistError } = await admin.from('artists').select('genre').eq('id', me.artistId).maybeSingle()
  if (artistError || !artist) {
    console.error('POST /api/events: artist lookup failed', artistError?.code)
    return fail(500, 'Could not create the night.')
  }

  const { data: eventId, error } = await admin.rpc('create_artist_event', {
    p_user_id: me.uid,
    p_artist_id: me.artistId,
    p_name: name,
    p_venue: venue,
    p_city: city.name,
    p_lat: city.lat,
    p_lng: city.lng,
    p_starts_at: startsAt.toISOString(),
    p_ends_at: endsAt.toISOString(),
    p_kind: kind,
    p_genres: artist.genre ? [artist.genre] : [],
    // RPC-ul primește null pentru „fără descriere”, chiar dacă tipurile generate cer string
    p_blurb: blurb as string,
  })
  if (error || !eventId) {
    if (error?.message === 'too_many_nights') {
      return fail(409, 'You already have 10 upcoming nights.', 'too_many_nights')
    }
    if (error?.message === 'mentions_artist') {
      return fail(400, "Your night can't use another artist's name.", 'mentions_artist')
    }
    if (error?.message === 'text_invalid') {
      return fail(400, 'Use letters, numbers and the usual punctuation.', 'text_invalid')
    }
    if (error?.message === 'invalid_date') {
      return fail(400, 'Pick a date and time from the next two years.', 'invalid_date')
    }
    console.error('POST /api/events: create_artist_event failed', error?.code, error?.message)
    return fail(500, 'Could not create the night.')
  }

  return Response.json({ event_id: eventId }, { status: 201, headers: NO_STORE })
}
