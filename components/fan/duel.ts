import type { SquadPoints } from "@/hooks/use-squad-points";

// squad_points dă 10 puncte pe clip (contracte.md)
export const POINTS_PER_CLIP = 10;
// fan_points: +50 pentru fiecare seară în care squad-ul tău e pe primul loc (contracte.md)
export const POINTS_PER_WIN = 50;

export type Duel = { mine: SquadPoints; rival: SquadPoints; line: string };

// Battles (07): squad-ul tău contra celui mai apropiat rival. rows vin sortate descrescător după puncte.
export function findDuel(rows: SquadPoints[], squadId: string | null | undefined): Duel | null {
  const i = rows.findIndex((r) => r.squadId === squadId);
  if (i === -1 || rows.length < 2) return null;
  const mine = rows[i];
  // pe primul loc te uiți în spate, altfel la squad-ul din fața ta
  const rival = rows[i === 0 ? 1 : i - 1];
  const gap = Math.abs(rival.points - mine.points);
  const line =
    gap === 0
      ? `Tied with ${rival.name}. One clip takes the lead.`
      : i === 0
        ? `You lead ${rival.name} by ${gap} points.`
        : `${Math.floor(gap / POINTS_PER_CLIP) + 1} clips to pass ${rival.name}.`;
  return { mine, rival, line };
}
