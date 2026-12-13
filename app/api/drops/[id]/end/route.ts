import { dropAccessProblem } from '@/lib/db/artist-auth'
import { createAdminClient } from '@/lib/supabase/admin'

// POST /api/drops/[id]/end (contracte.md, Fluxul DROP, pasul 6)
// Nu primește nimic. Pune drops.status = 'ended', trimite pe drop:{event_id}
// broadcast-ul `ended` cu { type, drop_id } și creează rândul din drop_edits
// cu status 'queued' (pentru AI), sau 'failed' dacă drop-ul n-are niciun clip.
// Răspunde 201 { drop_edit_id }.
// E idempotentă: un al doilea apel pe același drop răspunde 200 cu același
// drop_edit_id, fără să mai trimită `ended`.
// Creează și memories (pasul 10): câte unul pentru fiecare clip, deblocat la
// starts_at + 21 de zile. Un al doilea apel adaugă doar ce lipsește. Dacă
// pasul ăsta pică, răspunsul e același.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

type Admin = ReturnType<typeof createAdminClient>

// Rândul din drop_edits pentru drop: îl creează dacă lipsește (drop_id e unic).
// Un drop fără niciun clip primește montajul direct `failed`: n-are ce tăia, iar dashboard-ul nu mai stă pe
// „AI edit in progress” (un jurat care apasă DROP fără telefoane pe /drop vede pe loc starea de final).
async function ensureDropEdit(admin: Admin, dropId: string) {
  const existing = await admin.from('drop_edits').select('id').eq('drop_id', dropId).maybeSingle()
  if (existing.error) return { id: null, error: existing.error }
  if (existing.data) return { id: existing.data.id, error: null }

  const { count, error: countError } = await admin
    .from('drop_clips')
    .select('id', { count: 'exact', head: true })
    .eq('drop_id', dropId)
  if (countError) return { id: null, error: countError }

  const inserted = await admin
    .from('drop_edits')
    .insert({ drop_id: dropId, status: count === 0 ? 'failed' : 'queued' })
    .select('id')
    .single()
  if (!inserted.error) return { id: inserted.data.id, error: null }

  // Două apeluri în paralel: celălalt a inserat primul.
  if (inserted.error.code === '23505') {
    const again = await admin.from('drop_edits').select('id').eq('drop_id', dropId).single()
    return { id: again.data?.id ?? null, error: again.error }
  }
  return { id: null, error: inserted.error }
}

// Memories pentru clipurile drop-ului (create_memories e idempotentă). Nu schimbă
// niciodată răspunsul lui /end: o eroare aici doar se loghează, iar ruta de
// deblocare pentru demo le completează oricum.
async function ensureMemories(admin: Admin, dropId: string) {
  const { error } = await admin.rpc('create_memories', { p_drop_id: dropId })
  if (error) console.error('POST /api/drops/[id]/end: create_memories failed', error)
}

export async function POST(request: Request, ctx: RouteContext<'/api/drops/[id]/end'>) {
  const { id: dropId } = await ctx.params
  if (!UUID_RE.test(dropId)) {
    return Response.json({ error: 'Drop id must be a uuid.' }, { status: 400 })
  }

  const admin = createAdminClient()

  // Închide artistul drop-ului (drops.artist_id, headliner-ul serii) sau oricine are PIN-ul comun.
  const { data: owner, error: ownerError } = await admin.from('drops').select('artist_id').eq('id', dropId).maybeSingle()
  if (ownerError) {
    console.error('POST /api/drops/[id]/end: drop lookup failed', ownerError.code)
    return Response.json({ error: 'Could not end the drop.' }, { status: 500 })
  }
  const accessProblem = await dropAccessProblem(request, owner?.artist_id ?? null)
  if (accessProblem) return accessProblem

  // Doar un drop `live` trece în `ended`.
  const { data: ended, error: updateError } = await admin
    .from('drops')
    .update({ status: 'ended' })
    .eq('id', dropId)
    .eq('status', 'live')
    .select('id, event_id')
    .maybeSingle()
  if (updateError) {
    console.error('POST /api/drops/[id]/end: update failed', updateError)
    return Response.json({ error: 'Could not end the drop.' }, { status: 500 })
  }

  if (!ended) {
    // Nu era live: fie nu există, fie e deja terminat (al doilea apel).
    const { data: drop, error: dropError } = await admin
      .from('drops')
      .select('id, status')
      .eq('id', dropId)
      .maybeSingle()
    if (dropError) {
      console.error('POST /api/drops/[id]/end: drop lookup failed', dropError)
      return Response.json({ error: 'Could not end the drop.' }, { status: 500 })
    }
    if (!drop) {
      return Response.json({ error: 'Drop not found.' }, { status: 404 })
    }
    if (drop.status !== 'ended') {
      return Response.json({ error: `Drop is ${drop.status}, not live.` }, { status: 409 })
    }
    const edit = await ensureDropEdit(admin, dropId)
    if (edit.error || !edit.id) {
      console.error('POST /api/drops/[id]/end: drop_edit lookup failed', edit.error)
      return Response.json({ error: 'Could not end the drop.' }, { status: 500 })
    }
    // Completează și un clip înregistrat chiar înainte de primul /end.
    await ensureMemories(admin, dropId)
    return Response.json({ drop_edit_id: edit.id }, { status: 200 })
  }

  const edit = await ensureDropEdit(admin, dropId)
  if (edit.error || !edit.id) {
    console.error('POST /api/drops/[id]/end: drop_edit insert failed', edit.error)
    return Response.json({ error: 'Drop ended, but the edit could not be queued.' }, { status: 500 })
  }

  // `ended` e doar informativ pentru telefoane: dacă pică (răspuns de eroare sau
  // excepție de rețea), drop-ul rămâne terminat și răspunsul e tot 201, cu memories.
  const channel = admin.channel(`drop:${ended.event_id}`)
  try {
    const sent = await channel.httpSend('ended', { type: 'ended', drop_id: dropId })
    if (!sent.success) {
      console.error('POST /api/drops/[id]/end: ended broadcast failed', sent.status, sent.error)
    }
  } catch (error) {
    console.error('POST /api/drops/[id]/end: ended broadcast threw', error instanceof Error ? error.message : error)
  } finally {
    await admin.removeChannel(channel).catch(() => {})
  }

  // După broadcast, ca `ended` să plece la fel de repede ca până acum.
  await ensureMemories(admin, dropId)

  return Response.json({ drop_edit_id: edit.id }, { status: 201 })
}
