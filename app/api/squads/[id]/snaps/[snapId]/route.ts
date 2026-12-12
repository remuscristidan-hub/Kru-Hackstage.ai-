import { connection } from 'next/server'

import { accountMemberOf, fail, NO_STORE, requireAccount, snapPaths, UUID_RE } from '@/lib/db/access'

// /api/squads/[id]/snaps/[snapId] (contracte.md, Ghid §11). Doar membrii
// squad-ului, cu cont.
//
// POST: publică poza după upload. Primește { caption?: string } (1–80 de
//   caractere). Serverul verifică întâi că fișierul din spate a ajuns în
//   Storage; selfie-ul intră doar dacă a ajuns și el. Abia apoi scrie rândul,
//   deci realtime-ul anunță doar poze care există.
//   201 { snap: { id, profile_id, caption, created_at, back_url, front_url } }.
//   Un al doilea apel întoarce 200 cu aceeași poză. 409 { reason:
//   'photo_missing' } dacă poza din spate n-a ajuns.
//
// DELETE: fanul își șterge poza: întâi fișierele, apoi rândul. Cere cont și să
//   fie autorul pozei, nu și să mai fie membru (merge și după ce a ieșit din
//   squad). 200 { deleted: true }; 404 dacă poza nu există sau nu e a lui.

const URL_EXPIRES_IN = 600

type Admin = Extract<Awaited<ReturnType<typeof accountMemberOf>>, { ok: true }>['admin']

async function signedSnap(
  admin: Admin,
  row: { id: string; profile_id: string; caption: string | null; created_at: string; back_path: string; front_path: string | null },
) {
  const paths = row.front_path ? [row.back_path, row.front_path] : [row.back_path]
  const { data: signed } = await admin.storage.from('squad-snaps').createSignedUrls(paths, URL_EXPIRES_IN)
  const urlOf = (path: string | null) =>
    path ? (signed?.find((item) => item.path === path && !item.error)?.signedUrl ?? null) : null
  return {
    id: row.id,
    profile_id: row.profile_id,
    caption: row.caption,
    created_at: row.created_at,
    back_url: urlOf(row.back_path),
    front_url: urlOf(row.front_path),
  }
}

async function fileExists(admin: Admin, path: string): Promise<boolean> {
  // exists() întoarce { data: false } când fișierul lipsește și aruncă la alte erori.
  const { data } = await admin.storage.from('squad-snaps').exists(path)
  return data === true
}

export async function POST(request: Request, ctx: RouteContext<'/api/squads/[id]/snaps/[snapId]'>) {
  await connection()

  const { id: squadId, snapId } = await ctx.params
  if (!UUID_RE.test(snapId)) return fail(400, 'Snap id must be a uuid.')
  const access = await accountMemberOf(squadId)
  if (!access.ok) return access.response
  const { uid, admin } = access

  let caption: string | null = null
  try {
    const body = (await request.json()) as { caption?: unknown } | null
    if (body && body.caption !== undefined && body.caption !== null) {
      if (typeof body.caption !== 'string') return fail(400, 'caption must be a string.', 'invalid_body')
      const trimmed = body.caption.trim()
      if (trimmed.length > 80) return fail(400, 'caption has at most 80 characters.', 'invalid_body')
      caption = trimmed.length > 0 ? trimmed : null
    }
  } catch {
    // body gol: fără caption
  }

  const paths = snapPaths(squadId, uid, snapId)

  // Deja publicată (retry): aceeași poză.
  const { data: existing, error: existingError } = await admin
    .from('squad_snaps')
    .select('id, profile_id, caption, created_at, back_path, front_path')
    .eq('id', snapId)
    .maybeSingle()
  if (existingError) {
    console.error('POST /api/squads/[id]/snaps/[snapId]: lookup failed', existingError.code)
    return fail(500, 'Could not publish the snap.')
  }
  if (existing) {
    if (existing.profile_id !== uid || existing.back_path !== paths.back) return fail(404, 'Snap not found.')
    return Response.json({ snap: await signedSnap(admin, existing) }, { status: 200, headers: NO_STORE })
  }

  let backThere: boolean
  let frontThere: boolean
  try {
    ;[backThere, frontThere] = await Promise.all([fileExists(admin, paths.back), fileExists(admin, paths.front)])
  } catch (error) {
    console.error('POST /api/squads/[id]/snaps/[snapId]: storage check failed', (error as { status?: number })?.status)
    return fail(500, 'Could not publish the snap.')
  }
  if (!backThere) return fail(409, 'Upload the photo first.', 'photo_missing')

  const { data: row, error: insertError } = await admin
    .from('squad_snaps')
    .insert({
      id: snapId,
      squad_id: squadId,
      profile_id: uid,
      back_path: paths.back,
      front_path: frontThere ? paths.front : null,
      caption,
    })
    .select('id, profile_id, caption, created_at, back_path, front_path')
    .single()
  if (insertError) {
    console.error('POST /api/squads/[id]/snaps/[snapId]: insert failed', insertError.code)
    return fail(500, 'Could not publish the snap.')
  }

  return Response.json({ snap: await signedSnap(admin, row) }, { status: 201, headers: NO_STORE })
}

export async function DELETE(_request: Request, ctx: RouteContext<'/api/squads/[id]/snaps/[snapId]'>) {
  await connection()

  const { id: squadId, snapId } = await ctx.params
  if (!UUID_RE.test(squadId)) return fail(400, 'Squad id must be a uuid.')
  if (!UUID_RE.test(snapId)) return fail(400, 'Snap id must be a uuid.')
  // Ștergerea cere autorul, nu calitatea de membru: un fan ieșit din squad își
  // poate șterge pozele pe care membrii rămași le văd încă. Căutarea de mai jos,
  // după id, squad și profile_id = uid, e verificarea de proprietar.
  const access = await requireAccount()
  if (!access.ok) return access.response
  const { uid, admin } = access

  const { data: row, error } = await admin
    .from('squad_snaps')
    .select('id, back_path, front_path')
    .eq('id', snapId)
    .eq('squad_id', squadId)
    .eq('profile_id', uid)
    .maybeSingle()
  if (error) {
    console.error('DELETE /api/squads/[id]/snaps/[snapId]: lookup failed', error.code)
    return fail(500, 'Could not delete the snap.')
  }
  if (!row) return fail(404, 'Snap not found.')

  const paths = snapPaths(squadId, uid, snapId)
  const { error: removeError } = await admin.storage.from('squad-snaps').remove([paths.back, paths.front])
  if (removeError) {
    console.error('DELETE /api/squads/[id]/snaps/[snapId]: removal failed', removeError.message)
    return fail(500, 'Could not delete the snap.')
  }
  const { error: deleteError } = await admin.from('squad_snaps').delete().eq('id', snapId)
  if (deleteError) {
    console.error('DELETE /api/squads/[id]/snaps/[snapId]: delete failed', deleteError.code)
    return fail(500, 'Could not delete the snap.')
  }

  return Response.json({ deleted: true }, { status: 200, headers: NO_STORE })
}
