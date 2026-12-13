import 'server-only'

import type { Admin } from '@/lib/db/access'

// @username-ul fanului (profiles.handle), contracte.md, Ghid §13.
// - 3–24 caractere: litere mici, cifre, punct și underscore; începe și se
//   termină cu literă sau cifră; fără două puncte la rând (ca pe Instagram).
// - unic, fără să țină cont de literele mari (indexul profiles_handle_lower_key);
// - nu poate fi un nume rezervat, handle-ul unui artist din DB sau o variantă
//   a lui (inna.ro, inna_1, inna2), ca nimeni să nu se dea drept artist.

export const HANDLE_RE = /^[a-z0-9][a-z0-9._]{1,22}[a-z0-9]$/

export const RESERVED_HANDLES = new Set([
  'kru',
  'admin',
  'administrator',
  'support',
  'help',
  'official',
  'moderator',
  'staff',
  'team',
])

export type HandleProblem = 'handle_invalid' | 'handle_reserved' | 'handle_taken'

export function handleFormatOk(handle: string): boolean {
  return HANDLE_RE.test(handle) && !handle.includes('..')
}

// „Ana Popescu” → „ana.popescu”: fără diacritice, litere mici, spațiile devin
// puncte, restul caracterelor dispar.
export function slugifyName(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[\s\-]+/g, '.')
    .replace(/[^a-z0-9._]/g, '')
    .replace(/\.{2,}/g, '.')
    .replace(/^[._]+|[._]+$/g, '')
    .slice(0, 24)
    .replace(/[._]+$/g, '')
  return base
}

// Ce problemă are handle-ul (sau null dacă e liber). ownId = profilul care îl
// cere: propriul handle e „liber” pentru el.
export async function handleProblem(admin: Admin, handle: string, ownId?: string): Promise<HandleProblem | null> {
  if (!handleFormatOk(handle)) return 'handle_invalid'
  if (RESERVED_HANDLES.has(handle)) return 'handle_reserved'
  // ilike fără diferență între litere mari și mici; _ și % se caută ca text.
  const exact = handle.replace(/[\\%_]/g, (c) => `\\${c}`)
  const [artists, { data: taken }] = await Promise.all([
    artistHandles(admin),
    admin.from('profiles').select('id').ilike('handle', exact).limit(2),
  ])
  if (looksLikeArtist(handle, artists)) return 'handle_reserved'
  if (taken && taken.some((row) => row.id !== ownId)) return 'handle_taken'
  return null
}

type ArtistKey = { handle: string; skeletons: string[] }

// Handle-urile artiștilor din DB, cu litere mici, și scheletele handle-ului și numelui lor.
async function artistHandles(admin: Admin): Promise<ArtistKey[]> {
  const { data } = await admin.from('artists').select('handle, name')
  return (data ?? []).map((row) => ({
    handle: row.handle.toLowerCase(),
    skeletons: [skeleton(row.handle), skeleton(row.name.trim().toLowerCase().replace(/^(the|dj|mc)\s+/, ''))],
  }))
}

// Ca kru_skeleton din bază (migrația artist_accounts_hardening_2): fără diacritice și semne, iar literele și cifrele
// care seamănă devin una (l/1/i, 0/o, rn/m...), ca „lnna” sau „i.nna” să fie tot INNA.
const FOLD_FROM = 'ăâîșşțţéèëêáàäöőüűóòíì'
const FOLD_TO = 'aaisstteeeeaaaoouuooii'
const LOOK_FROM = '013456789l'
const LOOK_TO = 'oieasgtbgi'
export function skeleton(value: string): string {
  const folded = [...value.replace(/[!|]/g, 'l').toLowerCase()]
    .map((c) => (FOLD_FROM.includes(c) ? FOLD_TO[FOLD_FROM.indexOf(c)] : c))
    .join('')
    .replace(/[^a-z0-9]/g, '')
  return [...folded]
    .map((c) => (LOOK_FROM.includes(c) ? LOOK_TO[LOOK_FROM.indexOf(c)] : c))
    .join('')
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w')
    .replace(/cl/g, 'd')
}

// inna, inna.ro, inna_1, inna2: handle-ul artistului, singur sau urmat de
// punct, underscore sau cifre. innamorata nu e blocat.
// Comparat ca text, nu ca regex: handle-urile artiștilor noi pot avea puncte („a.a” nu blochează „ana.popescu”).
// În plus, același schelet ca handle-ul sau numele unui artist („lnna”, „1nna”, „i.nna”), ca triggerul din bază.
function looksLikeArtist(handle: string, artists: ArtistKey[]): boolean {
  const key = skeleton(handle)
  return artists.some(
    ({ handle: artist, skeletons }) =>
      handle === artist ||
      (handle.startsWith(artist) && /[._0-9]/.test(handle.charAt(artist.length))) ||
      (key.length >= 4 && skeletons.includes(key)),
  )
}

// Până la 3 variante libere pornind de la o bază (ex. ana.popescu →
// ana.popescu1, ana_popescu, ana.popescu.ro).
export async function suggestHandles(admin: Admin, base: string, ownId?: string): Promise<string[]> {
  const root = base.slice(0, 20).replace(/[._]+$/g, '')
  if (root.length < 2) return []
  const candidates = [
    root,
    root.replace(/\./g, '_'),
    `${root}.ro`,
    ...Array.from({ length: 6 }, (_, i) => `${root}${i + 1}`),
    `${root}${Math.floor(10 + Math.random() * 90)}`,
  ].filter((candidate, i, all) => all.indexOf(candidate) === i && handleFormatOk(candidate) && !RESERVED_HANDLES.has(candidate))
  if (candidates.length === 0) return []

  const [{ data: takenRows }, artists] = await Promise.all([
    admin.from('profiles').select('id, handle').in('handle', candidates),
    artistHandles(admin),
  ])
  const taken = new Set((takenRows ?? []).filter((row) => row.id !== ownId).map((row) => row.handle.toLowerCase()))
  return candidates
    .filter((candidate) => !taken.has(candidate) && !looksLikeArtist(candidate, artists))
    .slice(0, 3)
}
