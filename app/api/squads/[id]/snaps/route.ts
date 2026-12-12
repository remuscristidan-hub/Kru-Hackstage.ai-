import { randomUUID } from 'node:crypto'

import { connection } from 'next/server'

import { accountMemberOf, fail, NO_STORE, snapPaths } from '@/lib/db/access'

// /api/squads/[id]/snaps (contracte.md, Ghid §11): pozele din squad, în stilul
// BeReal. Doar membrii squad-ului, cu cont.
//
// POST: rezervă o poză și dă linkurile de upload.
//   Primește { front?: boolean } (implicit true: poză cu camera din spate și
//   selfie). Răspunde 201 { snap_id, back: { path, token },
//   front: { path, token } | null }. Telefonul urcă fișierele cu
//   uploadToSignedUrl(path, token, blob, { contentType: 'image/jpeg' }), apoi
//   publică poza cu POST /api/squads/[id]/snaps/[snapId].
//
// GET: pozele squad-ului, cele mai noi primele (30 pe pagină; ?before=<ISO>
//   pentru pagina următoare). Răspunde 200 { squad_id, snaps: [{ id,
//   profile_id, handle, full_name, avatar_color, caption, created_at, back_url,
//   front_url }], url_expires_in: 600 }. Linkurile sunt semnate de 10 minute,
//   doar din căile scrise de server.

const URL_EXPIRES_IN = 600
const PAGE_SIZE = 30

export async function POST(request: Request, ctx: RouteContext<'/api/squads/[id]/snaps'>) {
  await connection()

  const { id: squadId } = await ctx.params
  const access = await accountMemberOf(squadId)
  if (!access.ok) return access.response
  const { uid, admin } = access

  let withFront = true
  try {
    const body = (await request.json()) as { front?: unknown } | null
    if (body && body.front !== undefined) {
      if (typeof body.front !== 'boolean') return fail(400, 'front must be a boolean.', 'invalid_body')
      withFront = body.front
    }
  } catch {
    // body gol: valoarea implicită (cu selfie)
  }

  const snapId = randomUUID()
  const paths = snapPaths(squadId, uid, snapId)
  const bucket = admin.storage.from('squad-snaps')

  const { data: back, error: backError } = await bucket.createSignedUploadUrl(paths.back, { upsert: true })
  if (backError) {
    console.error('POST /api/squads/[id]/snaps: signed upload URL failed', backError.message)
    return fail(500, 'Could not prepare the upload.')
  }
  let front: { path: string; token: string } | null = null
  if (withFront) {
    const { data, error } = await bucket.createSignedUploadUrl(paths.front, { upsert: true })
    if (error) {
      console.error('POST /api/squads/[id]/snaps: signed upload URL failed', error.message)
      return fail(500, 'Could not prepare the upload.')
    }
    front = { path: data.path, token: data.token }
  }

  return Response.json(
    { snap_id: snapId, back: { path: back.path, token: back.token }, front },
    { status: 201, headers: NO_STORE },
  )
}

export async function GET(request: Request, ctx: RouteContext<'/api/squads/[id]/snaps'>) {
  await connection()

  const { id: squadId } = await ctx.params
  const access = await accountMemberOf(squadId)
  if (!access.ok) return access.response
  const { admin } = access

  const before = new URL(request.url).searchParams.get('before')
  if (before !== null && Number.isNaN(Date.parse(before))) {
    return fail(400, 'before must be an ISO date.', 'invalid_query')
  }

  let query = admin
    .from('squad_snaps')
    .select('id, profile_id, caption, created_at, back_path, front_path, profiles(handle, full_name, avatar_color)')
    .eq('squad_id', squadId)
    .order('created_at', { ascending: false })
    .limit(PAGE_SIZE)
  if (before !== null) query = query.lt('created_at', new Date(before).toISOString())

  const { data: rows, error } = await query
  if (error) {
    console.error('GET /api/squads/[id]/snaps: select failed', error.code)
    return fail(500, 'Could not load the snaps.')
  }

  const paths = rows.flatMap((row) => (row.front_path ? [row.back_path, row.front_path] : [row.back_path]))
  const urlByPath = new Map<string, string>()
  if (paths.length > 0) {
    const { data: signed, error: signError } = await admin.storage
      .from('squad-snaps')
      .createSignedUrls(paths, URL_EXPIRES_IN)
    if (signError) {
      console.error('GET /api/squads/[id]/snaps: signing failed', signError.message)
      return fail(500, 'Could not load the snaps.')
    }
    for (const item of signed) {
      if (item.path && item.signedUrl && !item.error) urlByPath.set(item.path, item.signedUrl)
    }
  }

  const snaps = rows
    .map((row) => ({
      id: row.id,
      profile_id: row.profile_id,
      handle: row.profiles?.handle ?? null,
      full_name: row.profiles?.full_name ?? null,
      avatar_color: row.profiles?.avatar_color ?? null,
      caption: row.caption,
      created_at: row.created_at,
      back_url: urlByPath.get(row.back_path) ?? null,
      front_url: row.front_path ? (urlByPath.get(row.front_path) ?? null) : null,
    }))
    .filter((snap) => snap.back_url !== null)

  return Response.json({ squad_id: squadId, snaps, url_expires_in: URL_EXPIRES_IN }, { status: 200, headers: NO_STORE })
}
