// Vârsta fanului la data de azi din București (contracte.md, Fluxul DROP, pasul 9).
// Doar pentru POST /api/me/photo. Data nașterii nu se salvează, nu se loghează și
// nu ajunge în Postgres: funcția primește string-ul și întoarce doar vârsta.
//
// ageInBucharest('2012-12-12', now) → 14, sau null dacă data nu e validă:
// - format strict YYYY-MM-DD;
// - o zi reală din calendar (fără 30 februarie);
// - anul cel puțin 1900 și data nu în viitor (față de azi, în București).
// O zi de naștere pe 29 februarie contează, în anii fără 29, de la 1 martie.

const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/

const BUCHAREST_DATE = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Europe/Bucharest',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

function todayInBucharest(now: Date): { year: number; month: number; day: number } {
  const parts = BUCHAREST_DATE.formatToParts(now)
  const get = (type: 'year' | 'month' | 'day') => Number(parts.find((part) => part.type === type)?.value)
  return { year: get('year'), month: get('month'), day: get('day') }
}

export function ageInBucharest(birthDate: string, now: Date = new Date()): number | null {
  const match = DATE_RE.exec(birthDate)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (year < 1900) return null

  // Ziua trebuie să existe: Date.UTC mută 2010-02-30 pe 2 martie.
  const check = new Date(Date.UTC(year, month - 1, day))
  if (check.getUTCFullYear() !== year || check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) {
    return null
  }

  const today = todayInBucharest(now)
  if (!Number.isFinite(today.year) || !Number.isFinite(today.month) || !Number.isFinite(today.day)) return null

  const birthdayNotYet = today.month < month || (today.month === month && today.day < day)
  const inFuture =
    year > today.year || (year === today.year && (month > today.month || (month === today.month && day > today.day)))
  if (inFuture) return null

  return today.year - year - (birthdayNotYet ? 1 : 0)
}
