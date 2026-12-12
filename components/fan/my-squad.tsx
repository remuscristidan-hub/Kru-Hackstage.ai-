"use client";

import Link from "next/link";
import { primaryButton } from "@/components/fan/fan-button";
import { SquadName } from "@/components/fan/squad-name";
import { useFanProfile } from "@/hooks/use-join-squad";


// Squad-ul fanului e cel salvat la join (un fan, un squad în demo)
export function MySquad() {
  const profile = useFanProfile();
  if (profile === undefined) return <div className="h-48 rounded-card bg-snow/12" />;

  if (profile === null) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">No squad yet</p>
        <p className="font-display text-title-sm">Find your crew for the next DROP.</p>
        <Link href="/discover" className={primaryButton}>
          Find a squad
        </Link>
      </section>
    );
  }

  // fanul solo n-are chat (contract „DROP solo”, punctul 5)
  if (!profile.squadId) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">Filming solo · {profile.nickname}</p>
        <p className="font-display text-title-sm">Squads get a chat and battle for prizes.</p>
        <Link href={`/discover/${profile.eventId}`} className={primaryButton}>
          Find a squad
        </Link>
      </section>
    );
  }

  return (
    <Link href={`/squads/${profile.squadId}`} className="flex flex-col gap-3 rounded-card bg-pink p-5 text-ink">
      <p className="text-label uppercase">Your squad · {profile.nickname}</p>
      <SquadName name={profile.squadName ?? "Your squad"} />
      <span className={primaryButton}>Open chat</span>
    </Link>
  );
}
