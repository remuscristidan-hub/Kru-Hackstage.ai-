"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { animate, motion, useMotionValue, useTransform } from "motion/react";
import { Eye, Heart, X } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { kindLabel } from "@/components/fan/event-date";
import { SquadName } from "@/components/fan/squad-name";
import { SquadPreview } from "@/components/fan/squad-preview";

type FeedSquad = { id: string; name: string; maxMembers: number; members: number; tags: string[] };
export type SwipeEvent = { name: string; kind: string; date: string; squads: FeedSquad[] };

const SWIPE_PX = 120;
// mock: înlocuiește cu varianta lg din components/ui/button când o restilizează Design+Pitch (56 px, pastilă)
const BUTTON = "h-14 w-full rounded-full px-6 text-button font-bold";

export function SquadSwipe({ event }: { event: SwipeEvent }) {
  const [index, setIndex] = useState(0);
  const squad = event.squads[index];

  if (event.squads.length === 0) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">{event.name}</p>
        <p className="font-display text-title-sm">No squads yet.</p>
        <Link href="/discover" className={buttonVariants({ size: "lg", className: BUTTON })}>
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
      <button onClick={() => setIndex(0)} className={buttonVariants({ size: "lg", className: BUTTON })}>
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
  const [previewOpen, setPreviewOpen] = useState(false);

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
            {event.date} · {kindLabel(event.kind)}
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
          aria-label={`Preview ${squad.name}`}
          onClick={() => setPreviewOpen(true)}
          className="flex size-14 items-center justify-center rounded-full bg-ink text-lime"
        >
          <Eye size={24} aria-hidden />
        </button>
        <button
          aria-label={`Join ${squad.name}`}
          onClick={() => fling(1)}
          className="flex size-14 items-center justify-center rounded-full bg-pink text-ink"
        >
          <Heart size={24} aria-hidden />
        </button>
      </div>
      {previewOpen && <SquadPreview squadId={squad.id} onClose={() => setPreviewOpen(false)} />}
    </div>
  );
}
