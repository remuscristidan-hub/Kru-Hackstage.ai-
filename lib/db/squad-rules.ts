// Regulile unui squad creat de fan (POST /api/squads, contracte.md): aceleași pe server și în formular.
// Fără `server-only`: le importă și formularul din components/fan.

// numele: 2–24 de caractere, litere (cu diacritice), cifre, spații și câteva semne; începe cu literă sau cifră
export const SQUAD_NAME_MIN = 2
export const SQUAD_NAME_MAX = 24
export const SQUAD_NAME_RE = /^[\p{L}\p{N}][\p{L}\p{N} '&.!-]*$/u

// câți intră în squad, cu tot cu cel care îl face
export const SQUAD_SIZES = [4, 6, 8, 10] as const
export const SQUAD_DEFAULT_SIZE = 8

// vibe-urile se aleg dintr-o listă (cele din squad-urile de acum), nu se scriu: fără text liber pe carduri
export const SQUAD_VIBES = [
  'pop', 'house', 'techno', 'hip-hop', 'trap', 'indie', 'dance', 'bass',
  'front row', 'singalong', 'glitter', 'chill', 'all night', 'late night', 'afterparty',
  'sunset', 'beach', 'dark room', 'locals', 'all weekend',
] as const
export const SQUAD_MAX_VIBES = 3

// spațiile multiple devin unul; numele se păstrează cum l-a scris fanul (literele mari rămân)
export const cleanSquadName = (raw: string) => raw.trim().replace(/\s+/g, ' ')

export function squadNameProblem(name: string): string | null {
  if (name.length < SQUAD_NAME_MIN) return `At least ${SQUAD_NAME_MIN} characters.`
  if (name.length > SQUAD_NAME_MAX) return `At most ${SQUAD_NAME_MAX} characters.`
  if (!SQUAD_NAME_RE.test(name)) return 'Letters, numbers, spaces and . & \' ! - only.'
  return null
}
