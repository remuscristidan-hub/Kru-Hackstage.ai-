// mock: înlocuiește cu components/ui/button (varianta lg, 56 px) când o restilizează Design+Pitch.
// Fără buttonVariants: tailwind-merge ia text-button drept culoare și șterge culoarea textului
// (așa ieșea „Turn on camera” alb pe lime). Aici clasele nu trec prin merge, deci rămân toate.
const BASE =
  "inline-flex h-14 w-full shrink-0 items-center justify-center gap-2 rounded-full px-6 text-button font-bold " +
  "transition-transform duration-150 ease-out active:scale-97 motion-reduce:transition-none motion-reduce:active:scale-100 " +
  "disabled:pointer-events-none disabled:opacity-60 aria-disabled:opacity-60";

// primary = CTA-ul ecranului (punk/lime cu text ink); dark = pe cardurile colorate; outline = acțiunea secundară
export const primaryButton = `${BASE} bg-lime text-ink`;
export const darkButton = `${BASE} bg-ink text-snow`;
export const outlineButton = `${BASE} border border-pink text-snow`;
// hot = momentele urgente (SOS); text black, nu ink: ink pe pink are 4,2:1, sub 4,5
export const hotButton = `${BASE} bg-pink text-black`;
