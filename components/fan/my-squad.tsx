"use client";

import Link from "next/link";
import { buttonVariants } from "@/components/ui/button";
import { SquadName } from "@/components/fan/squad-name";
import { useFanProfile } from "@/hooks/use-join-squad";

// mock: înlocuiește cu varianta lg din components/ui/button când o restilizează Design+Pitch (56 px, pastilă)
const BUTTON = "h-14 w-full rounded-full px-6 text-button font-bold";

// Squad-ul fanului e cel salvat la join (un fan, un squad în demo)
export function MySquad() {
  const profile = useFanProfile();
  if (profile === undefined) return <div className="h-48 rounded-card bg-snow/12" />;

  if (profile === null) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">No squad yet</p>
        <p className="font-display text-title-sm">Find your crew for the next DROP.</p>
        <Link href="/discover" className={buttonVariants({ size: "lg", className: BUTTON })}>
          Find a squad
        </Link>
      </section>
    );
  }

  return (
    <Link href={`/squads/${profile.squadId}`} className="flex flex-col gap-3 rounded-card bg-pink p-5 text-ink">
      <p className="text-label uppercase">Your squad · {profile.nickname}</p>
      <SquadName name={profile.squadName} />
      <span className={buttonVariants({ size: "lg", className: BUTTON })}>Open chat</span>
    </Link>
  );
}
