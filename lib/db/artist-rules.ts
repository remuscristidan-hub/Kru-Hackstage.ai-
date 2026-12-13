// Regulile contului de artist și ale serilor lui (contracte.md, „Artiștii cu cont”).
// Fără server-only: le folosesc și formularele, ca să arate aceleași limite ca serverul.
// Baza le verifică din nou (migrația artist_accounts): genul, bio-ul, formatul handle-ului.

// genurile serilor din Discover; artists_genre_known are aceeași listă
export const ARTIST_GENRES = ['pop', 'dance', 'electronic', 'house', 'techno', 'hip-hop', 'trap', 'rock', 'indie', 'disco'] as const
export type ArtistGenre = (typeof ARTIST_GENRES)[number]

export const ARTIST_NAME_MIN = 2
export const ARTIST_NAME_MAX = 40
export const ARTIST_BIO_MAX = 160
// numele de scenă: litere latine cu diacriticele românești, cifre, spațiu și . & ' ’ ! -
// (artist_name_problem are aceeași listă: literele chirilice sau grecești care arată ca latinele nu trec)
export const ARTIST_NAME_RE = /^[A-Za-z0-9ĂÂÎȘȚŞŢăâîșțşţ .&'’!-]+$/
// numele serii, locul și descrierea: aceleași litere, plus semnele de pe un afiș (create_artist_event are aceeași listă)
export const NIGHT_TEXT_RE = /^[A-Za-z0-9ĂÂÎȘȚŞŢăâîșțşţ .,&'’!?:;()/#+@-]+$/
// bio-ul e text liber, dar fără litere chirilice sau grecești (care arată ca latinele) și fără caractere invizibile
export const LOOKALIKE_RE = /[\u0370-\u03ff\u0400-\u052f\u200b-\u200f\u2060\ufeff]/

export const NIGHT_NAME_MIN = 2
export const NIGHT_NAME_MAX = 60
export const VENUE_MIN = 2
export const VENUE_MAX = 60
export const BLURB_MAX = 80
// o seară pusă de un artist ține 5 ore (events.ends_at)
export const NIGHT_HOURS = 5

export const NIGHT_KINDS = ['concert', 'club', 'festival'] as const
export type NightKind = (typeof NIGHT_KINDS)[number]

// motivele de la POST /api/artists, cu textul pentru formular
export const ARTIST_NAME_PROBLEMS: Record<string, string> = {
  name_invalid: `Your stage name needs ${ARTIST_NAME_MIN}–${ARTIST_NAME_MAX} characters: letters, numbers, spaces and . & ' ! -`,
  handle_invalid: '5–24 characters: lowercase letters, numbers, dots and underscores.',
  name_reserved: 'That name is reserved.',
  name_taken: 'That name belongs to an artist already on kru.',
  handle_taken: 'That @handle is taken.',
}

// Contul de artist (app_metadata.kru_artist, pus doar de POST /api/artists) nu e cont de fan: rutele de fan îl
// refuză, ca jwt_is_account() în bază (migrația artist_accounts_hardening)
export const isArtistAccount = (appMetadata: unknown) =>
  (appMetadata as { kru_artist?: unknown } | null | undefined)?.kru_artist === true

export const isGenre = (value: unknown): value is ArtistGenre =>
  typeof value === 'string' && (ARTIST_GENRES as readonly string[]).includes(value)

export const isNightKind = (value: unknown): value is NightKind =>
  typeof value === 'string' && (NIGHT_KINDS as readonly string[]).includes(value)

// spațiile din capete pleacă, cele din mijloc devin unul singur
export const cleanText = (value: string) => value.trim().replace(/\s+/g, ' ')
