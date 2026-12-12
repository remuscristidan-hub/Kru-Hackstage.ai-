"use client";

import Link from "next/link";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { useFanProfile } from "@/hooks/use-join-squad";

// Hype (04, kru.md): provocările de la artist înainte de show. Singura provocare cu date acum e DROP-ul;
// provocările de brand vin când există tabelul lor. Battles nu are tab, deci drumul spre clasament trece pe aici.
export function Hype() {
  const profile = useFanProfile();

  if (profile === undefined) return <div aria-hidden className="h-64 rounded-card bg-snow/12" />;

  if (profile === null) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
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
      <section className="flex flex-col gap-3 rounded-card bg-pink p-5 text-black">
        <p className="text-label uppercase">Tonight&apos;s challenge</p>
        <h2 className="font-display text-display-md">Film the DROP.</h2>
        <p className="text-body-lg">
          When the artist hits DROP, every phone in the crowd films the same 15 seconds. The AI cuts them into one clip.
        </p>
        <Link href="/drop" className={primaryButton}>
          Get ready to film
        </Link>
      </section>

      <section aria-labelledby="race-title" className="flex flex-col gap-3 rounded-card border border-pink p-5">
        <h2 id="race-title" className="text-label text-snow/70 uppercase">
          Squad race
        </h2>
        <p className="font-display text-title-sm">Every clip is +10 for {profile.squadId ? (profile.squadName ?? "your squad") : "you"}.</p>
        <Link href="/battles" className={outlineButton}>
          See the battles
        </Link>
      </section>
    </>
  );
}
