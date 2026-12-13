import { connection } from 'next/server'

import { createAdminClient } from '@/lib/supabase/admin'
import { createClient } from '@/lib/supabase/server'
import { isArtistAccount } from '@/lib/db/artist-rules'

// GET /api/squads/[id]/members (contracte.md, tabelul API și Ghid §5)
// Membrii unui squad, în ordinea intrării, pentru preview și pagina squad-ului:
//   200 { squad_id, viewer_has_account, photo_expires_in: 600,
//         members: [{ profile_id, handle, full_name, avatar_color, joined_at, photo_url }] }
// full_name (numele real) apare, ca poza, doar dacă cel care cere are cont.
// Sesiunea e opțională. photo_url e un link semnat de 10 minute la poza din
// bucket-ul privat avatars, doar dacă cel care cere are cont și membrul are poză;
// altfel null. Cine n-are cont nu află cine are poză (nu există câmp has_photo).
// „Are cont” = claim-ul is_anonymous e false ȘI profilul lui are vârsta, acordul
// și poza (scrise doar de server). Orice altceva (fără sesiune, anonim, token
// vechi, profil șters) dă inițiale.
// Citirea se face cu cheia secretă: avatar_path nu e citibil de fani. Se semnează
// doar căi scrise de server (fixate pe {id}.jpg de un check), nimic de la client.
// Fanii solo nu au squad, deci nu apar aici. Fără cache.

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PHOTO_EXPIRES_IN = 600

const NO_STORE = {
  'Cache-Control': 'private, no-store',
  'CDN-Cache-Control': 'no-store',
  'Vercel-CDN-Cache-Control': 'no-store',
}

export async function GET(_request: Request, ctx: RouteContext<'/api/squads/[id]/members'>) {
  await connection()

  const { id: squadId } = await ctx.params
  if (!UUID_RE.test(squadId)) {
    return Response.json({ error: 'Squad id must be a uuid.' }, { status: 400, headers: NO_STORE })
  }

  const admin = createAdminClient()

  const { data: squad, error: squadError } = await admin
    .from('squads')
    .select('id, squad_members(joined_at, profiles(id, handle, full_name, avatar_color, avatar_path))')
    .eq('id', squadId)
    .maybeSingle()
  if (squadError) {
    console.error('GET /api/squads/[id]/members: select failed', squadError.code)
    return Response.json({ error: 'Could not load the squad.' }, { status: 500, headers: NO_STORE })
  }
  if (!squad) {
    return Response.json({ error: 'Squad not found.' }, { status: 404, headers: NO_STORE })
  }

  const viewerHasAccount = await viewerHasCompleteAccount(admin)

  const rows = squad.squad_members
    .filter((row) => row.profiles !== null)
    .sort((a, b) => Date.parse(a.joined_at) - Date.parse(b.joined_at))

  // Pozele, doar pentru cine are cont, toate dintr-un singur apel. Un link care
  // nu se poate face (fișier lipsă) dă null.
  const urlByPath = new Map<string, string>()
  if (viewerHasAccount) {
    const paths = rows
      .map((row) => row.profiles?.avatar_path)
      .filter((path): path is string => Boolean(path))
    if (paths.length > 0) {
      const { data: signed, error: signError } = await admin.storage
        .from('avatars')
        .createSignedUrls(paths, PHOTO_EXPIRES_IN)
      if (signError) {
        console.error('GET /api/squads/[id]/members: signing failed', signError.message)
      } else {
        for (const item of signed) {
          if (item.path && item.signedUrl && !item.error) urlByPath.set(item.path, item.signedUrl)
        }
      }
    }
  }

  const members = rows.map((row) => {
    const profile = row.profiles!
    const path = viewerHasAccount ? profile.avatar_path : null
    return {
      profile_id: profile.id,
      handle: profile.handle,
      full_name: viewerHasAccount ? profile.full_name : null,
      avatar_color: profile.avatar_color,
      joined_at: row.joined_at,
      photo_url: path ? (urlByPath.get(path) ?? null) : null,
    }
  })

  return Response.json(
    {
      squad_id: squad.id,
      viewer_has_account: viewerHasAccount,
      photo_expires_in: PHOTO_EXPIRES_IN,
      members,
    },
    { status: 200, headers: NO_STORE },
  )
}

// Fail-closed: true doar pentru un cont complet (claim is_anonymous false și
// profilul cu vârsta, acordul și poza). Orice eroare dă false.
async function viewerHasCompleteAccount(admin: ReturnType<typeof createAdminClient>): Promise<boolean> {
  try {
    const supabase = await createClient()
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims()
    const claims = claimsData?.claims
    if (claimsError || !claims?.sub || claims.is_anonymous !== false || isArtistAccount(claims.app_metadata)) return false

    const { data: viewer, error: viewerError } = await admin
      .from('profiles')
      .select('consent_at, age_confirmed_at, avatar_path')
      .eq('id', claims.sub)
      .maybeSingle()
    if (viewerError || !viewer) return false
    return Boolean(viewer.consent_at && viewer.age_confirmed_at && viewer.avatar_path)
  } catch {
    return false
  }
}
