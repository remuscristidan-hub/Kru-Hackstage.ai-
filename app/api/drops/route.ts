import { dropAccessProblem } from '@/lib/db/artist-auth'
import { DEMO_ARTIST_ID, DEMO_EVENT_ID } from '@/lib/db/demo'
import { createAdminClient } from '@/lib/supabase/admin'

// POST /api/drops (contracte.md, Fluxul DROP, pasul 3)
// Primește { event_id } (opțional: fără body se folosește evenimentul demo,
// ca `curl -X POST .../api/drops` să meargă). Creează drop-ul `live` cu
// starts_at = ora serverului + 5 s și trimite pe canalul drop:{event_id}
// broadcast-ul `countdown` cu { type, drop_id, starts_at }, fără subscribe.
// artist_id = headliner-ul evenimentului (billing 1), sau artistul demo dacă
// evenimentul n-are line-up. Răspunde 201 { drop_id, starts_at }.
// Apasă artistul serii (contul lui de artist e headliner-ul) sau, ca rezervă,
// oricine are PIN-ul comun (KRU_ARTIST_PIN), ca demo-ul pentru juriu.

// 5 s, nu 3: la testul din 12 dec (13:38) broadcast-ul a ajuns cu doar 1,6 s
// înainte de start. Un telefon care îl primește după starts_at filmează decalat.
const COUNTDOWN_MS = 5_000
// Fereastra unui drop în desfășurare: countdown + 15 s filmare + upload.
// Un al doilea POST în fereastra asta (dublu-click pe proiector) primește 409.
const ACTIVE_WINDOW_MS = 30_000
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: Request) {
  let eventId = DEMO_EVENT_ID

  const raw = await request.text()
  if (raw.trim()) {
    let body: unknown
    try {
      body = JSON.parse(raw)
    } catch {
      return Response.json({ error: 'Body must be valid JSON.' }, { status: 400 })
    }
    const candidate = (body as { event_id?: unknown } | null)?.event_id
    if (candidate !== undefined) {
      if (typeof candidate !== 'string' || !UUID_RE.test(candidate)) {
        return Response.json({ error: 'event_id must be a uuid.' }, { status: 400 })
      }
      eventId = candidate
    }
  }

  const supabase = createAdminClient()

  // Dublu-click: dacă e deja un drop în desfășurare pe eveniment, nu pornim altul.
  // În paralel: headliner-ul evenimentului (billing 1), artistul drop-ului. De el
  // depind caption-ul montajului (worker-ul citește drops.artists) și lista din
  // /artist/drops. Un eveniment fără line-up rămâne pe artistul demo.
  const activeSince = new Date(Date.now() - ACTIVE_WINDOW_MS).toISOString()
  const [{ data: active, error: activeError }, { data: headliner, error: headlinerError }] = await Promise.all([
    supabase
      .from('drops')
      .select('id, starts_at')
      .eq('event_id', eventId)
      .eq('status', 'live')
      .gt('starts_at', activeSince)
      .order('starts_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('event_artists')
      .select('artist_id')
      .eq('event_id', eventId)
      .order('billing', { ascending: true })
      .limit(1)
      .maybeSingle(),
  ])
  if (headlinerError) {
    console.error('POST /api/drops: headliner lookup failed, using the demo artist', headlinerError.code)
  }
  const artistId = headliner?.artist_id ?? DEMO_ARTIST_ID

  // înainte de orice răspuns despre drop-ul în desfășurare
  const accessProblem = await dropAccessProblem(request, headliner?.artist_id ?? null)
  if (accessProblem) return accessProblem

  if (activeError) {
    console.error('POST /api/drops: active drop lookup failed', activeError)
    return Response.json({ error: 'Could not create the drop.' }, { status: 500 })
  }
  if (active) {
    return Response.json(
      {
        error: 'A drop is already running for this event.',
        drop_id: active.id,
        // același format ISO ca la 201 (Postgres întoarce +00:00 în loc de Z)
        starts_at: active.starts_at ? new Date(active.starts_at).toISOString() : null,
      },
      { status: 409 },
    )
  }

  const startsAt = new Date(Date.now() + COUNTDOWN_MS).toISOString()
  const { data: drop, error: insertError } = await supabase
    .from('drops')
    .insert({ event_id: eventId, artist_id: artistId, status: 'live', starts_at: startsAt })
    .select('id')
    .single()

  if (insertError) {
    if (insertError.code === '23503') {
      return Response.json({ error: 'Event not found.' }, { status: 404 })
    }
    console.error('POST /api/drops: insert failed', insertError)
    return Response.json({ error: 'Could not create the drop.' }, { status: 500 })
  }

  // Broadcast prin REST: canalul nu trebuie abonat, doar închis după trimitere.
  // Dacă trimiterea pică (răspuns de eroare sau excepție de rețea pe Wi-Fi-ul sălii),
  // telefoanele n-au primit countdown-ul. Drop-ul se închide pe loc (ended, fără montaj),
  // ca următoarea apăsare să pornească un DROP nou, nu să primească 409 cu un drop pe
  // care nu l-a auzit nimeni.
  const channel = supabase.channel(`drop:${eventId}`)
  let broadcastError: string | null = null
  try {
    const sent = await channel.httpSend('countdown', {
      type: 'countdown',
      drop_id: drop.id,
      starts_at: startsAt,
    })
    if (!sent.success) broadcastError = `${sent.status} ${sent.error}`
  } catch (error) {
    broadcastError = error instanceof Error ? error.message : String(error)
  } finally {
    await supabase.removeChannel(channel).catch(() => {})
  }

  if (broadcastError) {
    console.error('POST /api/drops: countdown broadcast failed', broadcastError)
    const { error: closeError } = await supabase
      .from('drops')
      .update({ status: 'ended' })
      .eq('id', drop.id)
      .eq('status', 'live')
    if (closeError) console.error('POST /api/drops: closing the unheard drop failed', closeError.code)
    return Response.json(
      { error: 'The countdown broadcast failed. Press DROP again.', reason: 'broadcast_failed', drop_id: drop.id },
      { status: 502 },
    )
  }

  return Response.json({ drop_id: drop.id, starts_at: startsAt }, { status: 201 })
}
