"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { Eye, Heart, X } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { primaryButton } from "@/components/fan/fan-button";
import { initials } from "@/components/fan/initials";
import { kindLabel } from "@/components/fan/event-date";
import { EASE_ENTER, EASE_EXIT } from "@/components/fan/motion";
import { SquadName } from "@/components/fan/squad-name";
import { SquadPreview } from "@/components/fan/squad-preview";

type FeedSquad = { id: string; name: string; maxMembers: number; members: number; faces: string[]; tags: string[] };

// AvatarStack (componente.md): câți membri încap pe card fără să împingă textul pe două rânduri
const FACES = 5;
export type SwipeEvent = { name: string; kind: string; date: string; squads: FeedSquad[] };

const SWIPE_PX = 120;

export function SquadSwipe({ event }: { event: SwipeEvent }) {
  const [index, setIndex] = useState(0);
  const squad = event.squads[index];

  if (event.squads.length === 0) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">{event.name}</p>
        <p className="font-display text-title-sm">No squads yet.</p>
        <Link href="/discover" className={primaryButton}>
          See other events
        </Link>
      </section>
    );
  }

  return squad ? (
    <SquadDeck key={squad.id} event={event} squad={squad} onSkip={() => setIndex((i) => i + 1)} />
  ) : (
    <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
      <p className="text-label text-snow/70 uppercase">{event.name}</p>
      <p className="font-display text-title-sm">You&apos;ve seen every squad here.</p>
      <button onClick={() => setIndex(0)} className={primaryButton}>
        Start over
      </button>
    </section>
  );
}

function SquadDeck({ event, squad, onSkip }: { event: SwipeEvent; squad: FeedSquad; onSkip: () => void }) {
  const router = useRouter();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-8, 8]);
  const spots = squad.maxMembers - squad.members;
  const full = spots <= 0;
  const [previewOpen, setPreviewOpen] = useState(false);
  const reduceMotion = useReducedMotion();
  // un dublu-tap în timpul animației sărea două squad-uri sau deschidea /join de două ori
  const flinging = useRef(false);
  // un swipe care se termină pe „Join squad” nu trebuie să fie și click
  const dragged = useRef(false);

  // aruncă cardul în direcția swipe-ului (ease-exit, duration-slow), apoi: dreapta = join, stânga = următorul
  const fling = (dir: -1 | 1) => {
    if (flinging.current || (dir === 1 && full)) return;
    flinging.current = true;
    animate(x, dir * 600, { duration: reduceMotion ? 0 : 0.4, ease: EASE_EXIT }).then(() => {
      if (dir === -1) return onSkip();
      router.push(`/join/${squad.id}`);
      // dacă navigarea întârzie sau pică (offline), cardul revine în loc să lase ecranul fără niciun buton
      setTimeout(() => {
        flinging.current = false;
        animate(x, 0, { duration: reduceMotion ? 0 : 0.4, ease: EASE_ENTER });
      }, 4000);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <div aria-hidden className="absolute inset-0 rotate-3 rounded-card bg-lime" />
        {/* fiecare squad nou vine din teanc (SquadDeck se reface la fiecare squad, key = id) */}
        <div className="animate-deal">
          <motion.section
            drag={reduceMotion ? false : "x"}
            dragSnapToOrigin
            style={{ x, rotate }}
            onDragStart={() => (dragged.current = true)}
            onDragEnd={(_, info) => {
              if (Math.abs(info.offset.x) > SWIPE_PX) fling(info.offset.x > 0 ? 1 : -1);
              setTimeout(() => (dragged.current = false));
            }}
            onClickCapture={(e) => dragged.current && e.preventDefault()}
            // text-black, nu ink: ink pe pink are 4,2:1, sub pragul de 4,5 pentru textul mic
            className="relative flex cursor-grab touch-pan-y flex-col gap-3 rounded-card bg-pink p-5 text-black active:cursor-grabbing"
            aria-label={`${squad.name}, ${squad.members} of ${squad.maxMembers} in`}
          >
            <p className="text-label uppercase">
              {event.date} · {kindLabel(event.kind)}
            </p>
            <SquadName name={squad.name} />
            {squad.faces.length > 0 && (
              // mock: înlocuiește cu components/brand/AvatarStack. Poze reale vin cu conturile (contracte.md, Ghid §6); până atunci inițiale
              <ul aria-label="Members" className="flex">
                {squad.faces.slice(0, FACES).map((handle, i) => (
                  <li key={i} className="-ml-2.5 first:ml-0">
                    <Avatar className="size-11 ring-2 ring-pink">
                      <AvatarFallback className="bg-snow font-bold text-ink">
                        <span aria-hidden>{initials(handle)}</span>
                        <span className="sr-only">{handle}</span>
                      </AvatarFallback>
                    </Avatar>
                  </li>
                ))}
                {squad.faces.length > FACES && (
                  <li className="-ml-2.5 flex size-11 items-center justify-center rounded-full bg-black font-bold text-snow ring-2 ring-pink tabular-nums">
                    +{squad.faces.length - FACES}
                  </li>
                )}
              </ul>
            )}
            <p className="text-body-lg tabular-nums">
              {squad.members} of {squad.maxMembers} in · {full ? "Full" : `${spots} ${spots === 1 ? "spot" : "spots"} open`}
            </p>
            <ul className="flex flex-wrap gap-2">
              {squad.tags.map((tag) => (
                <li key={tag} className="rounded-full border border-black px-3 py-1.5 text-chip">
                  {tag}
                </li>
              ))}
            </ul>
            {full ? (
              <p className="text-body font-semibold">This squad is full. Swipe for the next one.</p>
            ) : (
              <Link href={`/join/${squad.id}`} className={primaryButton}>
                Join squad
              </Link>
            )}
          </motion.section>
        </div>
      </div>

      <div className="flex justify-center gap-6">
        <button
          aria-label={`Skip ${squad.name}`}
          onClick={() => fling(-1)}
          className="flex size-14 items-center justify-center rounded-full border border-pink text-snow transition-transform duration-150 active:scale-90 motion-reduce:transition-none"
        >
          <X size={24} aria-hidden />
        </button>
        <button
          aria-label={`Preview ${squad.name}`}
          onClick={() => setPreviewOpen(true)}
          className="flex size-14 items-center justify-center rounded-full bg-ink text-lime transition-transform duration-150 active:scale-90 motion-reduce:transition-none"
        >
          <Eye size={24} aria-hidden />
        </button>
        <button
          aria-label={`Join ${squad.name}`}
          onClick={() => fling(1)}
          disabled={full}
          className="flex size-14 items-center justify-center rounded-full bg-pink text-black transition-transform duration-150 active:scale-90 disabled:opacity-40 motion-reduce:transition-none"
        >
          <Heart size={24} aria-hidden />
        </button>
      </div>
      {previewOpen && <SquadPreview squadId={squad.id} onClose={() => setPreviewOpen(false)} />}
    </div>
  );
}
