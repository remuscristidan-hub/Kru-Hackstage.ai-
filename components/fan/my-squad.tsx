"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";
import { darkButton, primaryButton } from "@/components/fan/fan-button";
import { SquadTitle } from "@/components/fan/squad-title";
import { useFanProfile } from "@/hooks/use-join-squad";

// Cardul vine din teanc (animate-deal) peste un card rotit din spate, ca SquadCard din componente.md.
// Cardul din față pornește la 50 ms după cel din spate, ca să se vadă că e pus deasupra
const onTop = { animationDelay: "50ms" };

function Deck({ back, children }: { back: string; children: React.ReactNode }) {
  return (
    <div className="relative">
      <span aria-hidden className={`absolute inset-0 rotate-3 animate-deal rounded-card ${back}`} />
      {children}
    </div>
  );
}

// Squad-ul fanului e cel salvat la join (un fan, un squad în demo)
export function MySquad() {
  const profile = useFanProfile();
  if (profile === undefined) return <div className="h-64 rounded-card bg-snow/12" />;

  if (profile === null) {
    return (
      <Deck back="border border-snow/20">
        <section style={onTop} className="relative flex animate-deal flex-col gap-3 rounded-card border border-pink bg-black p-5">
          <p className="text-label text-snow/70 uppercase">No squad yet</p>
          <p className="font-display text-title">Find your crew for the next DROP.</p>
          <Link href="/discover" className={primaryButton}>
            Find a squad
          </Link>
        </section>
      </Deck>
    );
  }

  // fanul solo n-are chat (contract „DROP solo”, punctul 5)
  if (!profile.squadId) {
    return (
      <Deck back="border border-snow/20">
        <section style={onTop} className="relative flex animate-deal flex-col gap-3 rounded-card border border-pink bg-black p-5">
          <p className="text-label text-snow/70 uppercase">Filming solo · {profile.nickname}</p>
          <p className="font-display text-title">Squads get a chat and battle for prizes.</p>
          <Link href={`/discover/${profile.eventId}`} className={primaryButton}>
            Find a squad
          </Link>
        </section>
      </Deck>
    );
  }

  // cardul erou al ecranului: pe pink totul e text black opac (design-system: fără text ink sau transparent pe roșu/pink)
  return (
    <Deck back="bg-ink">
      <Link
        href={`/squads/${profile.squadId}`}
        style={onTop}
        className="relative flex animate-deal flex-col gap-4 rounded-card bg-pink p-5 text-black transition-transform duration-150 ease-out active:scale-97"
      >
        <span className="text-label uppercase">Your squad · {profile.nickname}</span>
        <SquadTitle name={profile.squadName ?? "Your squad"} tight />
        <span className={darkButton}>
          <MessageCircle size={20} aria-hidden />
          Open chat
        </span>
      </Link>
    </Deck>
  );
}
