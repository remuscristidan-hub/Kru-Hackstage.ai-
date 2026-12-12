import { connection } from 'next/server'

import { fail, NO_STORE, PHOTO_EXPIRES_IN, requireAccount, signPaths, UUID_RE } from '@/lib/db/access'

// /api/friends (contracte.md, Ghid §12): prietenii fanului, în afara squad-urilor.
// Doar cu cont.
//
// GET: 200 { friends: [card + since], incoming: [card + requested_at],
//   outgoing: [card + requested_at], photo_expires_in: 600 }.
//   card = { profile_id, handle, display_name, avatar_color, photo_url }.
//   photo_url e poza din cont, link semnat de 10 minute.
//
// POST { profile_id }: trimite o cerere sau o acceptă.
//   - cererea nouă: 201 { status: 'pending' };
//   - celălalt ți-a trimis deja o cerere: o accepți, 200 { status: 'friends' };
//   - sunteți deja prieteni: 200 { status: 'friends' }; cererea ta e deja
//     trimisă: 200 { status: 'pending' }.
//   400 (`invalid_body`, `self`), 404 { reason: 'not_found' } dacă profilul nu
//   există sau n-are cont.

type FriendRow = {
  requester_id: string
  addressee_id: string
  status: string
  created_at: string
  accepted_at: string | null
}

export async function GET() {
  await connection()

  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  const { data: rows, error } = await admin
    .from('friendships')
    .select('requester_id, addressee_id, status, created_at, accepted_at')
    .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`)
  if (error) {
    console.error('GET /api/friends: select failed', error.code)
    return fail(500, 'Could not load your friends.')
  }

  const otherOf = (row: FriendRow) => (row.requester_id === uid ? row.addressee_id : row.requester_id)
  const ids = [...new Set(rows.map(otherOf))]
  const profiles = new Map<string, { handle: string; display_name: string | null; avatar_color: string | null; avatar_path: string | null }>()
  if (ids.length > 0) {
    const { data, error: profilesError } = await admin
      .from('profiles')
      .select('id, handle, display_name, avatar_color, avatar_path')
      .in('id', ids)
    if (profilesError) {
      console.error('GET /api/friends: profiles failed', profilesError.code)
      return fail(500, 'Could not load your friends.')
    }
    for (const p of data) profiles.set(p.id, p)
  }
  const urls = await signPaths(
    admin,
    'avatars',
    [...profiles.values()].map((p) => p.avatar_path).filter((path): path is string => Boolean(path)),
  )

  const card = (id: string) => {
    const p = profiles.get(id)
    return {
      profile_id: id,
      handle: p?.handle ?? null,
      display_name: p?.display_name ?? null,
      avatar_color: p?.avatar_color ?? null,
      photo_url: p?.avatar_path ? (urls.get(p.avatar_path) ?? null) : null,
    }
  }

  const friends = rows
    .filter((row) => row.status === 'accepted')
    .map((row) => ({ ...card(otherOf(row)), since: row.accepted_at }))
    .sort((a, b) => (a.handle ?? '').localeCompare(b.handle ?? ''))
  const newestFirst = (a: { requested_at: string }, b: { requested_at: string }) =>
    Date.parse(b.requested_at) - Date.parse(a.requested_at)
  const incoming = rows
    .filter((row) => row.status === 'pending' && row.addressee_id === uid)
    .map((row) => ({ ...card(row.requester_id), requested_at: row.created_at }))
    .sort(newestFirst)
  const outgoing = rows
    .filter((row) => row.status === 'pending' && row.requester_id === uid)
    .map((row) => ({ ...card(row.addressee_id), requested_at: row.created_at }))
    .sort(newestFirst)

  return Response.json(
    { friends, incoming, outgoing, photo_expires_in: PHOTO_EXPIRES_IN },
    { status: 200, headers: NO_STORE },
  )
}

export async function POST(request: Request) {
  await connection()

  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  let target: unknown
  try {
    target = ((await request.json()) as { profile_id?: unknown } | null)?.profile_id
  } catch {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  if (typeof target !== 'string' || !UUID_RE.test(target)) {
    return fail(400, 'profile_id must be a uuid.', 'invalid_body')
  }
  if (target === uid) return fail(400, 'You cannot add yourself.', 'self')

  // Doar profiluri cu cont complet (avatar_path îl pune doar POST /api/me/account).
  const { data: profile, error: profileError } = await admin
    .from('profiles')
    .select('id, avatar_path')
    .eq('id', target)
    .maybeSingle()
  if (profileError) {
    console.error('POST /api/friends: profile lookup failed', profileError.code)
    return fail(500, 'Could not send the request.')
  }
  if (!profile?.avatar_path) return fail(404, 'No kru account with this id.', 'not_found')

  const pair = `and(requester_id.eq.${uid},addressee_id.eq.${target}),and(requester_id.eq.${target},addressee_id.eq.${uid})`
  const readPair = () =>
    admin.from('friendships').select('requester_id, addressee_id, status').or(pair).maybeSingle()

  const { data: existing, error: existingError } = await readPair()
  if (existingError) {
    console.error('POST /api/friends: lookup failed', existingError.code)
    return fail(500, 'Could not send the request.')
  }
  if (existing) return answerFor(existing)

  const { error: insertError } = await admin
    .from('friendships')
    .insert({ requester_id: uid, addressee_id: target })
  if (insertError) {
    // Cererea celuilalt a ajuns între timp (indexul unic pe pereche).
    if (insertError.code === '23505') {
      const { data: raced } = await readPair()
      if (raced) return answerFor(raced)
    }
    console.error('POST /api/friends: insert failed', insertError.code)
    return fail(500, 'Could not send the request.')
  }
  return Response.json({ status: 'pending' }, { status: 201, headers: NO_STORE })

  async function answerFor(row: { requester_id: string; addressee_id: string; status: string }) {
    if (row.status === 'accepted') return Response.json({ status: 'friends' }, { status: 200, headers: NO_STORE })
    if (row.requester_id === uid) return Response.json({ status: 'pending' }, { status: 200, headers: NO_STORE })
    // Celălalt ți-a trimis cererea: o accepți.
    const { error } = await admin
      .from('friendships')
      .update({ status: 'accepted', accepted_at: new Date().toISOString() })
      .eq('requester_id', row.requester_id)
      .eq('addressee_id', uid)
      .eq('status', 'pending')
    if (error) {
      console.error('POST /api/friends: accept failed', error.code)
      return fail(500, 'Could not accept the request.')
    }
    return Response.json({ status: 'friends' }, { status: 200, headers: NO_STORE })
  }
}
