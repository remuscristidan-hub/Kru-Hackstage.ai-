"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { Heart, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { SquadName } from "@/components/fan/squad-name";

type FeedSquad = { id: string; name: string; maxMembers: number; members: number; tags: string[] };
export type FeedEvent = {
  id: string;
  name: string;
  city: string;
  kind: string;
  featured: boolean;
  date: string;
  squads: FeedSquad[];
};

const SWIPE_PX = 120;
// mock: înlocuiește cu varianta lg din components/ui/button când o restilizează Design+Pitch (56 px, pastilă)
const BUTTON = "h-14 w-full rounded-full px-6 text-button font-bold";

export function Discover({ events }: { events: FeedEvent[] }) {
  const featured = events.filter((e) => e.featured);
  const [eventId, setEventId] = useState(featured[0]?.id);
  const [index, setIndex] = useState(0);
  const event = featured.find((e) => e.id === eventId);
  const squad = event?.squads[index];
  const others = events.filter((e) => !e.featured);

  return (
    <>
      <header className="flex flex-col gap-2">
        {event && (
          <p className="text-label text-snow/70 uppercase">
            {event.name} · {event.city}
          </p>
        )}
        <h1 className="font-display text-display-sm">
          Find your <span className="text-lime">squad</span> before the drop.
        </h1>
      </header>

      <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Events">
        {featured.map((e) => {
          const selected = e.id === eventId;
          return (
            <button
              key={e.id}
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setEventId(e.id);
                setIndex(0);
              }}
              className={`shrink-0 rounded-full border border-pink px-3.5 py-2 text-chip ${selected ? "bg-pink text-ink" : "text-snow"}`}
            >
              {e.city}
            </button>
          );
        })}
      </div>

      {event && squad ? (
        <SquadDeck key={squad.id} event={event} squad={squad} onSkip={() => setIndex((i) => i + 1)} />
      ) : (
        <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
          <p className="text-label text-snow/70 uppercase">{event?.name ?? "No events yet"}</p>
          <p className="font-display text-title-sm">You&apos;ve seen every squad here.</p>
          <button onClick={() => setIndex(0)} className={buttonVariants({ size: "lg", className: BUTTON })}>
            Start over
          </button>
        </section>
      )}

      {others.length > 0 && (
        <section aria-labelledby="more-events" className="flex flex-col gap-2">
          <h2 id="more-events" className="text-label text-snow/70 uppercase">
            More events
          </h2>
          <ul className="flex flex-col gap-2">
            {others.map((e) => (
              <li key={e.id} className="flex flex-col gap-1 rounded-card border border-pink p-5">
                <span className="font-display text-title-sm">{e.name}</span>
                <span className="text-body-sm text-snow/70">
                  {e.city} · {e.date} · {e.kind === "club" ? "Club night" : "Festival"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function SquadDeck({ event, squad, onSkip }: { event: FeedEvent; squad: FeedSquad; onSkip: () => void }) {
  const router = useRouter();
  const x = useMotionValue(0);
  const rotate = useTransform(x, [-200, 200], [-8, 8]);
  const spots = squad.maxMembers - squad.members;

  // aruncă cardul în direcția swipe-ului (ease-exit, duration-slow), apoi: dreapta = join, stânga = următorul
  const fling = (dir: -1 | 1) =>
    animate(x, dir * 600, { duration: 0.4, ease: [0.7, 0, 0.84, 0] }).then(() =>
      dir === 1 ? router.push(`/join/${squad.id}`) : onSkip(),
    );

  return (
    <div className="flex flex-col gap-4">
      <div className="relative">
        <div aria-hidden className="absolute inset-0 rotate-3 rounded-card bg-lime" />
        <motion.section
          drag="x"
          dragSnapToOrigin
          style={{ x, rotate }}
          onDragEnd={(_, info) => {
            if (Math.abs(info.offset.x) > SWIPE_PX) fling(info.offset.x > 0 ? 1 : -1);
          }}
          className="relative flex cursor-grab touch-pan-y flex-col gap-3 rounded-card bg-pink p-5 text-ink active:cursor-grabbing"
          aria-label={`${squad.name}, ${squad.members} of ${squad.maxMembers} in`}
        >
          <p className="text-label uppercase">
            {event.date} · {event.kind === "club" ? "Club night" : "Festival"}
          </p>
          <SquadName name={squad.name} />
          <p className="text-body-lg">
            {squad.members} of {squad.maxMembers} in · {spots > 0 ? `${spots} spots open` : "Full"}
          </p>
          <ul className="flex flex-wrap gap-2">
            {squad.tags.map((tag) => (
              <li key={tag} className="rounded-full border border-ink px-3 py-1.5 text-chip">
                {tag}
              </li>
            ))}
          </ul>
          <Link href={`/join/${squad.id}`} className={buttonVariants({ size: "lg", className: BUTTON })}>
            Join squad
          </Link>
        </motion.section>
      </div>

      <div className="flex justify-center gap-6">
        <button
          aria-label={`Skip ${squad.name}`}
          onClick={() => fling(-1)}
          className="flex size-14 items-center justify-center rounded-full border border-pink text-snow"
        >
          <X size={24} aria-hidden />
        </button>
        <button
          aria-label={`Join ${squad.name}`}
          onClick={() => fling(1)}
          className="flex size-14 items-center justify-center rounded-full bg-pink text-ink"
        >
          <Heart size={24} aria-hidden />
        </button>
      </div>
    </div>
  );
}
