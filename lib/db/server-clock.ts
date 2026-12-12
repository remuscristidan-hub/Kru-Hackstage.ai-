// Ceasul comun (contracte.md): diferența dintre ceasul telefonului și cel al
// serverului, ca toate telefoanele să înceapă filmarea în aceeași clipă.
// Rulează în browser. Pe /drop, o dată, înainte de DROP:
//
//   const offset = await measureServerOffset()
//   ...la countdown: const msUntilStart = Date.parse(starts_at) - serverNow(offset)
//
// Dacă /api/time nu răspunde, offset-ul e 0 și telefonul își folosește ceasul lui.

type Options = {
  /** Câte măsurători face (implicit 5). Se păstrează cea cu dus-întorsul cel mai scurt. */
  samples?: number
  /** Adresa rutei (implicit /api/time, pe același domeniu). */
  url?: string
}

export async function measureServerOffset({ samples = 5, url = '/api/time' }: Options = {}): Promise<number> {
  let best: { rtt: number; offset: number } | null = null

  for (let i = 0; i < samples; i++) {
    try {
      const t0 = Date.now()
      const res = await fetch(url, { cache: 'no-store' })
      const t1 = Date.now()
      if (!res.ok) continue
      const { server_ms } = (await res.json()) as { server_ms?: unknown }
      if (typeof server_ms !== 'number') continue

      const rtt = t1 - t0
      const offset = server_ms + rtt / 2 - t1
      if (!best || rtt < best.rtt) best = { rtt, offset }
    } catch {
      // rețea picată: încercăm din nou; dacă nu merge deloc, offset = 0
    }
  }

  return best ? Math.round(best.offset) : 0
}

/** Ora serverului, estimată pe telefon: Date.now() corectat cu offset-ul. */
export function serverNow(offset: number): number {
  return Date.now() + offset
}
