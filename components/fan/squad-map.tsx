"use client";

import { LiveMap } from "@/components/fan/live-map";
import { useFanProfile } from "@/hooks/use-join-squad";

// Vederea Map din pagina squad-ului (fostul tab Live). Harta și SOS-ul sunt ale squad-ului tău: SOS-ul pleacă
// în chatul lui, iar avatarele sunt ale membrilor lui. Pe squad-ul altcuiva arătăm doar de ce nu e harta acolo.
export function SquadMap({ squadId }: { squadId: string }) {
  const profile = useFanProfile();
  if (profile === undefined) return <div className="aspect-4/5 rounded-sheet bg-snow/12" />;
  if (profile?.squadId === squadId) return <LiveMap />;
  return (
    <section className="flex animate-rise flex-col gap-2 rounded-card border border-pink p-5">
      <p className="text-label text-snow/70 uppercase">Squad map</p>
      <p className="font-display text-title-sm">The map shows your own squad. Join this one to meet up with them.</p>
    </section>
  );
}
