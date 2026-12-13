import { artistPinProblem } from '@/lib/db/artist-pin'
import { createAdminClient } from '@/lib/supabase/admin'

// POST /api/drops/[id]/memories/unlock (contracte.md, pasul 10; doar pentru demo)
// Merge doar cu KRU_DEMO_UNLOCK=1 pe server; altfel răspunde 404, ca o rută care
// nu există. Pentru un drop `ended`: completează memories care lipsesc
// (create_memories), le deschide pe toate ale drop-ului (unlock_at în trecut) și
// trimite pe drop:{event_id} broadcast-ul `memories` cu { type, drop_id }.
// Răspunde 200 { unlocked }: câte s-au deschis acum (0 la al doilea apel).
// Nu arată nimic altcuiva: RLS dă fiecărui fan doar memories lui, iar linkurile
// la clipuri se semnează doar în GET /api/me/memories, din rândurile lui.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Marja acoperă diferența de ceas dintre Vercel și Postgres: memory-ul trebuie să
// fie deja deschis când RLS compară unlock_at cu now() din bază.
const CLOCK_MARGIN_MS = 60_000

export async function POST(request: Request, ctx: RouteContext<'/api/drops/[id]/memories/unlock'>) {
  if (process.env.KRU_DEMO_UNLOCK !== '1') {
    return Response.json({ error: 'Not found.' }, { status: 404 })
  }
  // doar cu PIN-ul comun, ca până acum: deblocarea e pentru demo-ul juriului, iar un cont de artist nu
  // sare peste cele 21 de zile pe drop-urile lui (review-ul de securitate, 13 dec)
  const pinProblem = artistPinProblem(request)
  if (pinProblem) return pinProblem

  const { id: dropId } = await ctx.params
  if (!UUID_RE.test(dropId)) {
    return Response.json({ error: 'Drop id must be a uuid.' }, { status: 400 })
  }

  const admin = createAdminClient()

  const { data: drop, error: dropError } = await admin
    .from('drops')
    .select('id, event_id, status')
    .eq('id', dropId)
    .maybeSingle()
  if (dropError) {
    console.error('POST /api/drops/[id]/memories/unlock: drop lookup failed', dropError)
    return Response.json({ error: 'Could not unlock the memories.' }, { status: 500 })
  }
  if (!drop) {
    return Response.json({ error: 'Drop not found.' }, { status: 404 })
  }
  if (drop.status !== 'ended') {
    return Response.json({ error: `Drop is ${drop.status}, not ended.` }, { status: 409 })
  }

  // Întâi completează ce lipsește: un /end la care create_memories a picat sau un
  // clip înregistrat chiar înainte de /end.
  const { error: createError } = await admin.rpc('create_memories', { p_drop_id: dropId })
  if (createError) {
    console.error('POST /api/drops/[id]/memories/unlock: create_memories failed', createError)
    return Response.json({ error: 'Could not unlock the memories.' }, { status: 500 })
  }

  const now = Date.now()
  const { data: opened, error: unlockError } = await admin
    .from('memories')
    .update({ unlock_at: new Date(now - CLOCK_MARGIN_MS).toISOString() })
    .eq('drop_id', dropId)
    .gt('unlock_at', new Date(now).toISOString())
    .select('id')
  if (unlockError) {
    console.error('POST /api/drops/[id]/memories/unlock: update failed', unlockError)
    return Response.json({ error: 'Could not unlock the memories.' }, { status: 500 })
  }
  const unlocked = opened.length

  // Broadcast-ul e doar un semnal pentru telefoanele de pe /drop; Me recitește
  // oricum la deschidere. Pleacă doar când chiar s-a deschis ceva.
  if (unlocked > 0) {
    const channel = admin.channel(`drop:${drop.event_id}`)
    try {
      const sent = await channel.httpSend('memories', { type: 'memories', drop_id: dropId })
      if (!sent.success) {
        console.error('POST /api/drops/[id]/memories/unlock: broadcast failed', sent.status, sent.error)
      }
    } catch (error) {
      console.error('POST /api/drops/[id]/memories/unlock: broadcast failed', error)
    } finally {
      await admin.removeChannel(channel)
    }
  }

  return Response.json({ unlocked }, { status: 200 })
}
