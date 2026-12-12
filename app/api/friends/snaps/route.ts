import { randomUUID } from 'node:crypto'

import { connection } from 'next/server'

import { fail, friendSnapPaths, NO_STORE, PHOTO_EXPIRES_IN, requireAccount, signPaths } from '@/lib/db/access'

// /api/friends/snaps (contracte.md, Ghid §12): feed-ul de poze pentru prieteni,
// în stilul BeReal. Doar cu cont.
//
// POST { front?: boolean } (implicit true): rezervă o poză și dă linkurile de
//   upload. 201 { snap_id, back: { path, token }, front: { path, token } | null }.
//   Telefonul urcă fișierele în bucket-ul friend-snaps cu uploadToSignedUrl,
//   apoi publică cu POST /api/friends/snaps/[snapId].
//
// GET (?before=<ISO> pentru pagina următoare): pozele tale și ale prietenilor
//   tăi acceptați, cele mai noi primele, câte 30.
//   200 { snaps: [{ id, profile_id, handle, full_name, avatar_color, caption, created_at,
//   back_url, front_url, mine }], url_expires_in: 600 }.

const PAGE_SIZE = 30

export async function POST(request: Request) {
  await connection()

  const access = await requireAccount()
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
  const paths = friendSnapPaths(uid, snapId)
  const bucket = admin.storage.from('friend-snaps')

  const { data: back, error: backError } = await bucket.createSignedUploadUrl(paths.back, { upsert: true })
  if (backError) {
    console.error('POST /api/friends/snaps: signed upload URL failed', backError.message)
    return fail(500, 'Could not prepare the upload.')
  }
  let front: { path: string; token: string } | null = null
  if (withFront) {
    const { data, error } = await bucket.createSignedUploadUrl(paths.front, { upsert: true })
    if (error) {
      console.error('POST /api/friends/snaps: signed upload URL failed', error.message)
      return fail(500, 'Could not prepare the upload.')
    }
    front = { path: data.path, token: data.token }
  }

  return Response.json(
    { snap_id: snapId, back: { path: back.path, token: back.token }, front },
    { status: 201, headers: NO_STORE },
  )
}

export async function GET(request: Request) {
  await connection()

  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  const before = new URL(request.url).searchParams.get('before')
  if (before !== null && Number.isNaN(Date.parse(before))) {
    return fail(400, 'before must be an ISO date.', 'invalid_query')
  }

  const { data: links, error: linksError } = await admin
    .from('friendships')
    .select('requester_id, addressee_id')
    .eq('status', 'accepted')
    .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`)
  if (linksError) {
    console.error('GET /api/friends/snaps: friendships failed', linksError.code)
    return fail(500, 'Could not load the snaps.')
  }
  const authors = [uid, ...links.map((l) => (l.requester_id === uid ? l.addressee_id : l.requester_id))]

  let query = admin
    .from('friend_snaps')
    .select('id, profile_id, caption, created_at, back_path, front_path, profiles(handle, full_name, avatar_color)')
    .in('profile_id', authors)
    .order('created_at', { ascending: false })
    .limit(PAGE_SIZE)
  if (before !== null) query = query.lt('created_at', new Date(before).toISOString())

  const { data: rows, error } = await query
  if (error) {
    console.error('GET /api/friends/snaps: select failed', error.code)
    return fail(500, 'Could not load the snaps.')
  }

  const urls = await signPaths(
    admin,
    'friend-snaps',
    rows.flatMap((row) => (row.front_path ? [row.back_path, row.front_path] : [row.back_path])),
  )

  const snaps = rows
    .map((row) => ({
      id: row.id,
      profile_id: row.profile_id,
      handle: row.profiles?.handle ?? null,
      full_name: row.profiles?.full_name ?? null,
      avatar_color: row.profiles?.avatar_color ?? null,
      caption: row.caption,
      created_at: row.created_at,
      back_url: urls.get(row.back_path) ?? null,
      front_url: row.front_path ? (urls.get(row.front_path) ?? null) : null,
      mine: row.profile_id === uid,
    }))
    .filter((snap) => snap.back_url !== null)

  return Response.json({ snaps, url_expires_in: PHOTO_EXPIRES_IN }, { status: 200, headers: NO_STORE })
}
