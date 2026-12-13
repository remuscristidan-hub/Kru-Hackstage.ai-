import { connection } from 'next/server'

import { fail, NO_STORE } from '@/lib/db/access'
import { sessionArtist } from '@/lib/db/artist-auth'
import { ARTIST_BIO_MAX, isGenre, LOOKALIKE_RE } from '@/lib/db/artist-rules'
import { createAdminClient } from '@/lib/supabase/admin'

// GET /api/artists/me: artistul contului din sesiune.
//   200 { artist_id, name, handle, genre, bio }; 401 fără cont de artist.
// PATCH /api/artists/me { bio?: string | null, genre?: string | null }: artistul își
//   schimbă descrierea (1–160 de caractere; "" sau null o șterge) și genul (din listă).
//   200 cu același corp ca GET. 400 invalid_body / bio_invalid / invalid_genre / mentions_artist
//   (bio-ul pomenește alt artist), 401.
// Numele și handle-ul nu se schimbă aici: sunt verificate la creare (artist_name_problem).

const SELECT = 'id, name, handle, genre, bio'

type Row = { id: string; name: string; handle: string; genre: string | null; bio: string | null }

const shape = (a: Row) => ({ artist_id: a.id, name: a.name, handle: a.handle, genre: a.genre, bio: a.bio })

const notArtist = () => fail(401, 'Sign in with your artist account.', 'artist_required')

export async function GET() {
  await connection()
  const me = await sessionArtist()
  if (!me) return notArtist()
  const admin = createAdminClient()
  const { data, error } = await admin.from('artists').select(SELECT).eq('id', me.artistId).maybeSingle()
  if (error || !data) {
    console.error('GET /api/artists/me: lookup failed', error?.code)
    return fail(500, 'Could not load your artist page.')
  }
  return Response.json(shape(data), { headers: NO_STORE })
}

export async function PATCH(request: Request) {
  const me = await sessionArtist()
  if (!me) return notArtist()

  let body: unknown
  try {
    body = await request.json()
  } catch {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  if (typeof body !== 'object' || body === null || Array.isArray(body)) {
    return fail(400, 'Body must be valid JSON.', 'invalid_body')
  }
  const { bio, genre } = body as Record<string, unknown>
  const update: { bio?: string | null; genre?: string | null } = {}
  if (bio !== undefined) {
    if (bio !== null && typeof bio !== 'string') return fail(400, 'Body must be valid JSON.', 'invalid_body')
    const clean = bio === null ? '' : bio.trim()
    if (clean.length > ARTIST_BIO_MAX) return fail(400, `Keep it under ${ARTIST_BIO_MAX} characters.`, 'bio_invalid')
    if (LOOKALIKE_RE.test(clean)) return fail(400, 'Use Latin letters in your bio.', 'bio_invalid')
    update.bio = clean ? clean.replace(/[ \t]+/g, ' ') : null
  }
  if (genre !== undefined) {
    if (genre !== null && !isGenre(genre)) return fail(400, 'Pick a genre from the list.', 'invalid_genre')
    update.genre = genre
  }
  if (Object.keys(update).length === 0) return fail(400, 'Nothing to change.', 'invalid_body')

  const admin = createAdminClient()
  // bio-ul nu pomenește alt artist („Official page of INNA”), ca numele serilor (text_mentions_other_artist)
  if (update.bio) {
    const { data: mentions, error: mentionsError } = await admin.rpc('text_mentions_other_artist', {
      p_text: update.bio,
      p_artist_id: me.artistId,
    })
    if (mentionsError) {
      console.error('PATCH /api/artists/me: text_mentions_other_artist failed', mentionsError.code)
      return fail(500, 'Could not save your artist page.')
    }
    if (mentions) return fail(400, "Your bio can't use another artist's name.", 'mentions_artist')
  }
  const { data, error } = await admin.from('artists').update(update).eq('id', me.artistId).select(SELECT).single()
  if (error) {
    if (error.code === '23514') return fail(400, `Keep it under ${ARTIST_BIO_MAX} characters.`, 'bio_invalid')
    console.error('PATCH /api/artists/me: update failed', error.code)
    return fail(500, 'Could not save your artist page.')
  }
  return Response.json(shape(data), { headers: NO_STORE })
}
