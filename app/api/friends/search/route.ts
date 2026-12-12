import { connection } from 'next/server'

import { fail, NO_STORE, PHOTO_EXPIRES_IN, requireAccount, signPaths } from '@/lib/db/access'

// GET /api/friends/search?q=<nickname> (contracte.md, Ghid §12). Doar cu cont.
// Caută după începutul nickname-ului (fără să țină cont de literele mari),
// doar printre fanii cu cont, fără tine, cel mult 20, în ordine alfabetică.
// 200 { results: [{ profile_id, handle, display_name, avatar_color, photo_url,
//   relation }], photo_expires_in: 600 }, cu relation = 'none' | 'friends' |
//   'pending_out' (ai trimis cererea) | 'pending_in' (ți-a trimis cererea).
// 400 dacă q are sub 2 sau peste 24 de caractere.

const MAX_RESULTS = 20

export async function GET(request: Request) {
  await connection()

  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  const q = (new URL(request.url).searchParams.get('q') ?? '').trim()
  if (q.length < 2 || q.length > 24) return fail(400, 'Search needs 2 to 24 characters.', 'invalid_query')
  // % și _ sunt caractere speciale în ilike: le căutăm ca text.
  const pattern = `${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`

  const { data: people, error } = await admin
    .from('profiles')
    .select('id, handle, display_name, avatar_color, avatar_path')
    .ilike('handle', pattern)
    .not('avatar_path', 'is', null)
    .neq('id', uid)
    .order('handle')
    .limit(MAX_RESULTS)
  if (error) {
    console.error('GET /api/friends/search: select failed', error.code)
    return fail(500, 'Could not search.')
  }

  const relation = new Map<string, 'friends' | 'pending_out' | 'pending_in'>()
  if (people.length > 0) {
    const ids = people.map((p) => p.id)
    const { data: rows, error: relError } = await admin
      .from('friendships')
      .select('requester_id, addressee_id, status')
      .or(`requester_id.eq.${uid},addressee_id.eq.${uid}`)
    if (relError) {
      console.error('GET /api/friends/search: relations failed', relError.code)
      return fail(500, 'Could not search.')
    }
    for (const row of rows) {
      const other = row.requester_id === uid ? row.addressee_id : row.requester_id
      if (!ids.includes(other)) continue
      relation.set(other, row.status === 'accepted' ? 'friends' : row.requester_id === uid ? 'pending_out' : 'pending_in')
    }
  }

  const urls = await signPaths(
    admin,
    'avatars',
    people.map((p) => p.avatar_path).filter((path): path is string => Boolean(path)),
  )

  const results = people.map((p) => ({
    profile_id: p.id,
    handle: p.handle,
    display_name: p.display_name,
    avatar_color: p.avatar_color,
    photo_url: p.avatar_path ? (urls.get(p.avatar_path) ?? null) : null,
    relation: relation.get(p.id) ?? 'none',
  }))

  return Response.json({ results, photo_expires_in: PHOTO_EXPIRES_IN }, { status: 200, headers: NO_STORE })
}
