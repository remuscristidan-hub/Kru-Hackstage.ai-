import { after } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { isArtistAccount } from '@/lib/db/artist-rules'

// POST /api/drops/[id]/clips (contracte.md, Fluxul DROP, pasul 5)
// Primește { squad_id, ext, duration_ms }. Fanul (profile_id) vine din sesiunea
// lui anonimă (cookie-uri, JWT verificat), niciodată din body.
// squad_id = squad-ul fanului, care trebuie să fie la evenimentul drop-ului;
// punctele merg la squad. squad_id null (sau lipsă) = fanul filmează singur:
// trebuie să fie în event_fans pentru evenimentul drop-ului, iar punctele merg
// în solo_points.
// Face upsert în drop_clips pe (drop_id, profile_id), ca retry-ul să nu dubleze
// clipul, și răspunde 201 { clip_id, path, token }. Telefonul urcă apoi fișierul
// cu supabase.storage.from('drop-clips').uploadToSignedUrl(path, token, file,
// { contentType: 'video/webm' | 'video/mp4' }).

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const EXTENSIONS = ['webm', 'mp4'] as const
type Extension = (typeof EXTENSIONS)[number]
const MAX_DURATION_MS = 60_000

type Admin = ReturnType<typeof createAdminClient>

// Cursa cu /end: statusul s-a citit `live`, dar /end a terminat drop-ul (și a făcut
// memories) înainte ca acest clip să fie salvat. Clipul are punctele, deci trebuie
// să primească și memory-ul (contracte.md, pasul 10). create_memories e idempotentă
// și lucrează doar pe drop-uri `ended`. Rulează după răspuns (after), ca să nu
// întârzie upload-ul; dacă pică, memory-ul se completează la /end repetat sau la
// deblocarea de demo, ca până acum.
async function ensureMemoriesIfEnded(admin: Admin, dropId: string) {
  const { data, error } = await admin.from('drops').select('status').eq('id', dropId).maybeSingle()
  if (error) {
    console.error('POST /api/drops/[id]/clips: status re-check failed', error)
    return
  }
  if (data?.status !== 'ended') return
  const { error: memoriesError } = await admin.rpc('create_memories', { p_drop_id: dropId })
  if (memoriesError) console.error('POST /api/drops/[id]/clips: create_memories failed', memoriesError)
}

// countdown 5 s + filmare 15 s + înregistrarea clipului pe un Wi-Fi încet, cu marjă: după asta un drop `live` e închis
const LATE_AFTER_MS = 120_000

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
  // Aplicația merge doar cu cont (migrația accounts_required): o sesiune anonimă
  // e doar pasul temporar cât fanul își face contul.
  if (claimsData.claims.is_anonymous !== false) {
    return Response.json({ error: 'Create your account first.', reason: 'account_required' }, { status: 403 })
  }
  // un cont de artist nu filmează ca fan (RLS îl oprește oricum la squad și la event_fans)
  if (isArtistAccount(claimsData.claims.app_metadata)) {
    return Response.json({ error: 'Use your fan account for this.', reason: 'artist_account' }, { status: 403 })
  }

  let body: { squad_id?: unknown; ext?: unknown; duration_ms?: unknown } | null
  try {
    body = await request.json()
  } catch {
    return Response.json({ error: 'Body must be valid JSON.' }, { status: 400 })
  }

  // null sau lipsă = solo; altfel trebuie să fie un uuid
  const rawSquadId = body?.squad_id
  if (rawSquadId !== undefined && rawSquadId !== null && (typeof rawSquadId !== 'string' || !UUID_RE.test(rawSquadId))) {
    return Response.json({ error: 'squad_id must be a uuid or null.' }, { status: 400 })
  }
  const squadId = typeof rawSquadId === 'string' ? rawSquadId : null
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
    .select('id, status, event_id, starts_at')
    .eq('id', dropId)
    .maybeSingle()
  if (dropError) {
    console.error('POST /api/drops/[id]/clips: drop lookup failed', dropError)
    return Response.json({ error: 'Could not register the clip.' }, { status: 500 })
  }
  if (!drop) {
    return Response.json({ error: 'Drop not found.' }, { status: 404 })
  }
  // Un drop rămas `live` (nimeni n-a chemat /end) nu mai primește clipuri noi după fereastra lui: altfel
  // clipurile și punctele ar curge oricât. Un clip deja înregistrat își poate relua upload-ul, ca după /end.
  const late = drop.status === 'live' && drop.starts_at !== null && Date.now() > Date.parse(drop.starts_at) + LATE_AFTER_MS
  if (drop.status !== 'live' || late) {
    // Retry după /end: un clip deja înregistrat cât drop-ul era live (upload pornit,
    // apoi picat pe Wi-Fi) primește un link de upload nou, pe aceeași cale. Montajul
    // așteaptă fișierele până la 60 s de la queued (contracte.md, pasul 7). Un clip
    // nou, înregistrat abia după /end, rămâne refuzat.
    if (drop.status === 'ended' || late) {
      const { data: existing, error: existingError } = await admin
        .from('drop_clips')
        .select('id, storage_path')
        .eq('drop_id', dropId)
        .eq('profile_id', profileId)
        .maybeSingle()
      if (existingError) {
        console.error('POST /api/drops/[id]/clips: existing clip lookup failed', existingError)
        return Response.json({ error: 'Could not register the clip.' }, { status: 500 })
      }
      if (existing) {
        const { data: signed, error: signError } = await admin.storage
          .from('drop-clips')
          .createSignedUploadUrl(existing.storage_path, { upsert: true })
        if (signError) {
          console.error('POST /api/drops/[id]/clips: signed upload URL failed', signError)
          return Response.json({ error: 'Could not prepare the upload.' }, { status: 500 })
        }
        // Un clip salvat în cursa cu /end poate fi fără memory: retry-ul îl completează.
        after(() => ensureMemoriesIfEnded(admin, dropId))
        return Response.json({ clip_id: existing.id, path: signed.path, token: signed.token }, { status: 201 })
      }
    }
    return Response.json({ error: 'This drop is not live anymore.' }, { status: 409 })
  }

  if (squadId) {
    // Punctele merg la squad, deci fanul trebuie să fie membru în squad-ul trimis,
    // iar squad-ul trebuie să fie la evenimentul drop-ului.
    const { data: membership, error: membershipError } = await admin
      .from('squad_members')
      .select('squad_id, squads!inner(event_id)')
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
    if (membership.squads.event_id !== drop.event_id) {
      return Response.json({ error: 'This squad is not at this event.', reason: 'wrong_event' }, { status: 403 })
    }
  } else {
    // Solo: fanul trebuie să fie înscris la evenimentul drop-ului.
    const { data: fan, error: fanError } = await admin
      .from('event_fans')
      .select('event_id')
      .eq('event_id', drop.event_id)
      .eq('profile_id', profileId)
      .maybeSingle()
    if (fanError) {
      console.error('POST /api/drops/[id]/clips: event_fans lookup failed', fanError)
      return Response.json({ error: 'Could not register the clip.' }, { status: 500 })
    }
    if (!fan) {
      return Response.json(
        { error: 'Join this event or a squad first.', reason: 'not_at_event' },
        { status: 403 },
      )
    }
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
  after(() => ensureMemoriesIfEnded(admin, dropId))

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
