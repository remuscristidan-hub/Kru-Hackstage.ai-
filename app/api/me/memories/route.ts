import { connection } from 'next/server'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'

// GET /api/me/memories (contracte.md, pasul 10 și Ghid §8)
// Memories fanului din sesiune (anonim sau cu cont), doar cele deja deblocate,
// cele mai noi primele:
//   200 { memories: [{ id, drop_id, event: { id, name, city }, dropped_at,
//         unlock_at, seen_at, created_at, clip_url }],
//         locked: { count, next_unlock_at }, url_expires_in: 600 }
// Rândurile se citesc cu clientul fanului, deci RLS dă doar memories lui,
// deblocate. clip_url e un link semnat de 10 minute la clipul lui din drop-clips,
// sau null dacă fișierul n-a ajuns. Linkurile se semnează doar din căile acestor
// rânduri, niciodată dintr-o cale sau un id venit de la client.
// `locked` e pentru banner: câte memories ale lui sunt încă blocate și când se
// deschide primul. Fără cache.

const URL_EXPIRES_IN = 600

const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
}

export async function GET() {
  await connection()

  const supabase = await createClient()
  const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
  const profileId = claimsData?.claims?.sub
  if (claimsError || !profileId) {
    return Response.json({ error: 'No session. Join a squad first.' }, { status: 401, headers: NO_STORE })
  }

  const { data: rows, error: rowsError } = await supabase
    .from('memories')
    .select(
      'id, drop_id, unlock_at, seen_at, created_at, events(id, name, city), drops(starts_at), drop_clips!memories_clip_id_fkey(storage_path)',
    )
    .order('unlock_at', { ascending: false })
  if (rowsError) {
    console.error('GET /api/me/memories: select failed', rowsError)
    return Response.json({ error: 'Could not load your memories.' }, { status: 500, headers: NO_STORE })
  }

  const admin = createAdminClient()

  // Linkurile la clipuri, toate dintr-un singur apel. Un fișier care lipsește dă null.
  const paths = rows.map((row) => row.drop_clips?.storage_path).filter((path): path is string => Boolean(path))
  const urlByPath = new Map<string, string>()
  if (paths.length > 0) {
    const { data: signed, error: signError } = await admin.storage
      .from('drop-clips')
      .createSignedUrls(paths, URL_EXPIRES_IN)
    if (signError) {
      console.error('GET /api/me/memories: signing failed', signError)
    } else {
      for (const item of signed) {
        if (item.path && item.signedUrl && !item.error) urlByPath.set(item.path, item.signedUrl)
      }
    }
  }

  // Bannerul: memories încă blocate ale fanului (RLS nu le arată, deci le citește serverul).
  const { data: next, count, error: lockedError } = await admin
    .from('memories')
    .select('unlock_at', { count: 'exact' })
    .eq('profile_id', profileId)
    .gt('unlock_at', new Date().toISOString())
    .order('unlock_at', { ascending: true })
    .limit(1)
  if (lockedError) {
    console.error('GET /api/me/memories: locked count failed', lockedError)
  }

  const memories = rows.map((row) => {
    const path = row.drop_clips?.storage_path
    return {
      id: row.id,
      drop_id: row.drop_id,
      event: row.events ? { id: row.events.id, name: row.events.name, city: row.events.city } : null,
      dropped_at: row.drops?.starts_at ?? null,
      unlock_at: row.unlock_at,
      seen_at: row.seen_at,
      created_at: row.created_at,
      clip_url: path ? (urlByPath.get(path) ?? null) : null,
    }
  })

  return Response.json(
    {
      memories,
      locked: {
        count: lockedError ? 0 : (count ?? 0),
        next_unlock_at: lockedError ? null : (next?.[0]?.unlock_at ?? null),
      },
      url_expires_in: URL_EXPIRES_IN,
    },
    { status: 200, headers: NO_STORE },
  )
}
