import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// POST /api/drops/[id]/clips (contracte.md, Fluxul DROP, pasul 5)
// Primește { squad_id, ext, duration_ms }. Fanul (profile_id) vine din sesiunea
// lui anonimă (cookie-uri, JWT verificat), niciodată din body.
// Face upsert în drop_clips pe (drop_id, profile_id), ca retry-ul să nu dubleze
// clipul, și răspunde 201 { clip_id, path, token }. Telefonul urcă apoi fișierul
// cu supabase.storage.from('drop-clips').uploadToSignedUrl(path, token, file,
// { contentType: 'video/webm' | 'video/mp4' }).

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EXTENSIONS = ['webm', 'mp4'] as const
type Extension = (typeof EXTENSIONS)[number]
const MAX_DURATION_MS = 60_000

export async function POST(request: Request, ctx: RouteContext<'/api/drops/[id]/clips'>) {
  const { id: dropId } = await ctx.params
  if (!UUID_RE.test(dropId)) {
    return Response.json({ error: 'Drop id must be a uuid.' }, { status: 400 })
  }

  // Cine e fanul: din sesiunea lui. getClaims() verifică semnătura JWT-ului.
  const supabase = await createClient()
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
  const profileId = claimsData?.claims?.sub
  if (claimsError || !profileId) {
    return Response.json({ error: 'No session. Join a squad first.' }, { status: 401 })
  }

  let body: { squad_id?: unknown; ext?: unknown; duration_ms?: unknown } | null
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Body must be valid JSON.' }, { status: 400 })
  }

  const squadId = body?.squad_id
  if (typeof squadId !== 'string' || !UUID_RE.test(squadId)) {
    return Response.json({ error: 'squad_id must be a uuid.' }, { status: 400 })
  }
  const ext = body?.ext
  if (typeof ext !== 'string' || !EXTENSIONS.includes(ext as Extension)) {
    return Response.json({ error: "ext must be 'webm' or 'mp4'." }, { status: 400 })
  }
  const rawDuration = body?.duration_ms
  let durationMs: number | null = null
  if (rawDuration !== undefined && rawDuration !== null) {
    if (typeof rawDuration !== 'number' || !Number.isFinite(rawDuration)) {
      return Response.json({ error: 'duration_ms must be a number.' }, { status: 400 })
    }
    durationMs = Math.round(rawDuration)
    if (durationMs <= 0 || durationMs > MAX_DURATION_MS) {
      return Response.json({ error: `duration_ms must be between 1 and ${MAX_DURATION_MS}.` }, { status: 400 })
    }
  }

  const admin = createAdminClient()

  const { data: drop, error: dropError } = await admin
    .from('drops')
    .select('id, status')
    .eq('id', dropId)
    .maybeSingle()
  if (dropError) {
    console.error('POST /api/drops/[id]/clips: drop lookup failed', dropError)
    return Response.json({ error: 'Could not register the clip.' }, { status: 500 })
  }
  if (!drop) {
    return Response.json({ error: 'Drop not found.' }, { status: 404 })
  }
  if (drop.status !== 'live') {
    return Response.json({ error: 'This drop is not live anymore.' }, { status: 409 })
  }

  // Punctele merg la squad, deci fanul trebuie să fie membru în squad-ul trimis.
  const { data: membership, error: membershipError } = await admin
    .from('squad_members')
    .select('squad_id')
    .eq('squad_id', squadId)
    .eq('profile_id', profileId)
    .maybeSingle()
  if (membershipError) {
    console.error('POST /api/drops/[id]/clips: membership lookup failed', membershipError)
    return Response.json({ error: 'Could not register the clip.' }, { status: 500 })
  }
  if (!membership) {
    return Response.json({ error: 'You are not a member of this squad.' }, { status: 403 })
  }

  const path = `${dropId}/${profileId}.${ext}`

  const { data: clip, error: clipError } = await admin
    .from('drop_clips')
    .upsert(
      { drop_id: dropId, squad_id: squadId, profile_id: profileId, storage_path: path, duration_ms: durationMs },
      { onConflict: 'drop_id,profile_id' },
    )
    .select('id')
    .single()
  if (clipError) {
    console.error('POST /api/drops/[id]/clips: upsert failed', clipError)
    return Response.json({ error: 'Could not register the clip.' }, { status: 500 })
  }

  // upsert: true, ca un retry să poată suprascrie fișierul deja urcat.
  const { data: signed, error: signError } = await admin.storage
    .from('drop-clips')
    .createSignedUploadUrl(path, { upsert: true })
  if (signError) {
    console.error('POST /api/drops/[id]/clips: signed upload URL failed', signError)
    return Response.json({ error: 'Could not prepare the upload.' }, { status: 500 })
  }

  return Response.json({ clip_id: clip.id, path: signed.path, token: signed.token }, { status: 201 })
}
