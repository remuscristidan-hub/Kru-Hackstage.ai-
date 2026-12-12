// ID-urile fixe ale datelor demo (supabase/seed.sql, vault/produs/contracte.md).
// Aici sunt DOAR ID-uri. Numele și imaginile sunt provizorii și se schimbă în
// seed, deci le citești din DB după ID, nu le scrii de mână în cod.

const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`

/** Evenimentul și artistul din fluxul DROP (dashboard-ul artistului). */
export const DEMO_EVENT_ID = id(1)
export const DEMO_ARTIST_ID = id(11)

/** Toate cele 10 evenimente din feed. */
export const DEMO_EVENT_IDS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(id)

/** Cele 4 evenimente cu design (`featured`): line-up și câte 3 squad-uri. */
export const DEMO_FEATURED_EVENT_IDS = [1, 2, 3, 4].map(id)

/** Toți cei 8 artiști inventați: …011–…013 sunt pe afișele celor 4 evenimente featured, …014–…018 doar în line-up-urile celorlalte 6 (pentru Match). */
export const DEMO_ARTIST_IDS = [11, 12, 13, 14, 15, 16, 17, 18].map(id)

/** Squad-urile fiecărui eveniment featured, după ID-ul evenimentului. */
export const DEMO_SQUAD_IDS_BY_EVENT: Record<string, string[]> = {
  [id(1)]: [21, 22, 23].map(id),
  [id(2)]: [24, 25, 26].map(id),
  [id(3)]: [27, 28, 29].map(id),
  [id(4)]: [30, 31, 32].map(id),
}

/** Squad-ul din fluxul DROP (Driftline). */
export const DEMO_SQUAD_ID = id(21)
