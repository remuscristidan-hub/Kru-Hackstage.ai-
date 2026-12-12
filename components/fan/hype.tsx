"use client";

import Link from "next/link";
import { Smartphone, Trophy, Video } from "lucide-react";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { useFanProfile } from "@/hooks/use-join-squad";

// telefoanele din mulțime: pulsează pe rând, în ritmul DROP-ului (animate-beat, 2,4 s), deci un val trece prin sală.
// 8 × 300 ms = o bătaie întreagă; valul pornește după ce cardul a ajuns pe ecran
const CROWD = Array.from({ length: 8 }, (_, i) => 400 + i * 300);

// Hype (04, kru.md): provocările de la artist înainte de show. Singura provocare cu date acum e DROP-ul;
// provocările de brand vin când există tabelul lor. Battles nu are tab, deci drumul spre clasament trece pe aici.
export function Hype() {
  const profile = useFanProfile();

  if (profile === undefined) return <div aria-hidden className="h-64 rounded-card bg-snow/12" />;

  if (profile === null) {
    return (
      <section className="flex animate-rise flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">No squad yet</p>
        <p className="font-display text-title-sm">Join a squad to take on the artist&apos;s challenges.</p>
        <Link href="/discover" className={primaryButton}>
          Find a squad
        </Link>
      </section>
    );
  }

  return (
    <>
      {/* provocarea vine ca o carte dată din teanc, apoi stickerul se lipește și valul pornește */}
      <section className="relative flex animate-deal flex-col gap-3 rounded-card bg-pink p-5 text-black">
        <span
          style={{ animationDelay: "300ms" }}
          className="absolute -top-3 right-4 -rotate-6 animate-stamp rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink uppercase"
        >
          15 sec
        </span>
        <p className="text-label uppercase">Tonight&apos;s challenge</p>
        <h2 className="font-display text-display-md">Film the DROP.</h2>
        <div aria-hidden className="flex justify-between py-1">
          {CROWD.map((delay) => (
            <Smartphone key={delay} size={26} className="origin-center animate-beat" style={{ animationDelay: `${delay}ms` }} />
          ))}
        </div>
        <p className="text-body-lg">
          When the artist hits DROP, every phone in the crowd films the same 15 seconds. The AI cuts them into one clip.
        </p>
        <Link href="/drop" className={primaryButton}>
          <Video size={20} aria-hidden />
          Get ready to film
        </Link>
      </section>

      <section
        aria-labelledby="race-title"
        style={{ animationDelay: "150ms" }}
        className="flex animate-rise flex-col gap-3 rounded-card border border-pink p-5"
      >
        <h2 id="race-title" className="text-label text-snow/70 uppercase">
          Squad race
        </h2>
        <p className="font-display text-title-sm">
          Every clip is <span className="text-lime">+10</span> for {profile.squadId ? (profile.squadName ?? "your squad") : "you"}.
        </p>
        <Link href="/battles" className={outlineButton}>
          <Trophy size={20} aria-hidden />
          See the battles
        </Link>
      </section>
    </>
  );
}
