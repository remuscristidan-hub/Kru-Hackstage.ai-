import { connection } from 'next/server'

import { fail, NO_STORE, requireAccount, UUID_RE } from '@/lib/db/access'
import {
  cleanSquadName,
  SQUAD_DEFAULT_SIZE,
  SQUAD_MAX_VIBES,
  SQUAD_SIZES,
  SQUAD_VIBES,
  squadNameProblem,
} from '@/lib/db/squad-rules'

// POST /api/squads (contracte.md, „API”): fanul își face singur un squad la o seară.
// Doar cu cont (requireAccount). Squad-ul îl scrie serverul, cu cheia secretă: fanul
// nu are drept de scriere pe squads. După 201, telefonul intră în squad ca la un join
// obișnuit (squad_members, RLS), deci cel care îl face e primul membru.
//
// Primește { event_id, name, max_members?, vibe_tags? }:
//   - name: 2–24 de caractere (lib/db/squad-rules.ts), spațiile multiple devin unul;
//   - max_members: 4, 6, 8 sau 10 (implicit 8);
//   - vibe_tags: cel mult 3, din SQUAD_VIBES, fără dubluri (implicit []).
// Răspunde 201 { squad_id, event_id, name, artist_name, max_members, vibe_tags }.
//   artist = headliner-ul serii (billing 1), ca la squad-urile din seed; null fără line-up.
// Erori { error, reason }: 400 (invalid_body, name_invalid, invalid_vibes), 401, 403
//   (account_required), 404 (not_found: seara nu există), 409 (event_over: seara s-a
//   terminat; name_taken: alt squad de la seara asta are numele, fără să țină cont de
//   literele mari; already_created: fanul a făcut deja un squad la seara asta, cu
//   squad_id și name, ca telefonul să-l poată trimite acolo).

type Body = { event_id?: unknown; name?: unknown; max_members?: unknown; vibe_tags?: unknown }

export async function POST(request: Request) {
  await connection()

  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  let body: Body | null
  try {
    body = (await request.json()) as Body | null
  } catch {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }

  const eventId = body?.event_id
  if (typeof eventId !== 'string' || !UUID_RE.test(eventId)) {
    return fail(400, 'event_id must be a uuid.', 'invalid_body')
  }
  if (typeof body?.name !== 'string') return fail(400, 'name is required.', 'invalid_body')
  const name = cleanSquadName(body.name)
  const nameProblem = squadNameProblem(name)
  if (nameProblem) return fail(400, nameProblem, 'name_invalid')

  const size = body.max_members ?? SQUAD_DEFAULT_SIZE
  if (typeof size !== 'number' || !(SQUAD_SIZES as readonly number[]).includes(size)) {
    return fail(400, `max_members must be one of ${SQUAD_SIZES.join(', ')}.`, 'invalid_body')
  }

  const tags = body.vibe_tags ?? []
  const vibes = SQUAD_VIBES as readonly string[]
  if (
    !Array.isArray(tags) ||
    tags.length > SQUAD_MAX_VIBES ||
    !tags.every((t): t is string => typeof t === 'string' && vibes.includes(t)) ||
    new Set(tags).size !== tags.length
  ) {
    return fail(400, `Pick up to ${SQUAD_MAX_VIBES} vibes from the list.`, 'invalid_vibes')
  }

  const { data: event, error: eventError } = await admin
    .from('events')
    .select('id, ends_at, event_artists(billing, artists(id, name))')
    .eq('id', eventId)
    .maybeSingle()
  if (eventError) {
    console.error('POST /api/squads: event lookup failed', eventError.code)
    return fail(500, 'Could not create the squad.')
  }
  if (!event) return fail(404, 'This night does not exist.', 'not_found')
  if (Date.parse(event.ends_at) < Date.now()) return fail(409, 'This night is over.', 'event_over')
  const headliner = event.event_artists.find((a) => a.billing === 1)?.artists ?? null

  // un squad pe fan la fiecare seară: răspunsul trimite fanul la cel pe care îl are deja
  const findMine = () =>
    admin.from('squads').select('id, name').eq('event_id', eventId).eq('created_by', uid).maybeSingle()
  const alreadyCreated = (mine: { id: string; name: string }) =>
    Response.json(
      { error: 'You already made a squad for this night.', reason: 'already_created', squad_id: mine.id, name: mine.name },
      { status: 409, headers: NO_STORE },
    )

  const { data: mine, error: mineError } = await findMine()
  if (mineError) {
    console.error('POST /api/squads: lookup failed', mineError.code)
    return fail(500, 'Could not create the squad.')
  }
  if (mine) return alreadyCreated(mine)

  const { data: squad, error: insertError } = await admin
    .from('squads')
    .insert({
      event_id: eventId,
      artist_id: headliner?.id ?? null,
      name,
      max_members: size,
      vibe_tags: tags,
      created_by: uid,
    })
    .select('id')
    .single()
  if (insertError) {
    // 23505: două cereri deodată de la același fan, sau numele e deja luat la seara asta
    if (insertError.code === '23505') {
      const { data: again } = await findMine()
      if (again) return alreadyCreated(again)
      return fail(409, 'A squad with this name already exists at this night.', 'name_taken')
    }
    console.error('POST /api/squads: insert failed', insertError.code)
    return fail(500, 'Could not create the squad.')
  }

  return Response.json(
    {
      squad_id: squad.id,
      event_id: eventId,
      name,
      artist_name: headliner?.name ?? null,
      max_members: size,
      vibe_tags: tags,
    },
    { status: 201, headers: NO_STORE },
  )
}
