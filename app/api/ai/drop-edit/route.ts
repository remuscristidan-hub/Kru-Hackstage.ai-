import { createAdminClient } from '@/lib/supabase/admin'

// POST /api/ai/drop-edit (contracte.md, Fluxul DROP, pașii 6–7)
// Primește { drop_id }. Montajul îl face worker-ul AI de pe laptop
// (scripts/ai/drop_worker.py), care ia singur rândurile `queued` din drop_edits.
// Ruta doar confirmă că drop-ul e în coada AI și răspunde cu statusul curent:
// 200 { status }, 404 dacă nu există rândul din drop_edits.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export async function POST(request: Request) {
  let dropId: unknown
  try {
    dropId = ((await request.json()) as { drop_id?: unknown }).drop_id
  } catch {
    return Response.json({ error: 'Body must be JSON: { drop_id }.' }, { status: 400 })
  }
  if (typeof dropId !== 'string' || !UUID_RE.test(dropId)) {
    return Response.json({ error: 'drop_id must be a uuid.' }, { status: 400 })
  }

  const admin = createAdminClient()
  const { data, error } = await admin
    .from('drop_edits')
    .select('status')
    .eq('drop_id', dropId)
    .maybeSingle()
  if (error) {
    console.error('POST /api/ai/drop-edit: select failed', error)
    return Response.json({ error: 'Could not read the edit.' }, { status: 500 })
  }
  if (!data) {
    return Response.json({ error: 'No edit for this drop. Call /api/drops/[id]/end first.' }, { status: 404 })
  }
  return Response.json({ status: data.status })
}
