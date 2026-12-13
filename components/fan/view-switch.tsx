"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Camera, Clapperboard, Users, Zap, type LucideIcon } from "lucide-react";
import { enter } from "@/components/fan/motion";

type View = { href: string; label: string; Icon: LucideIcon };

// Două vederi ale aceleiași pagini (Photos | People pe Friends, Challenge | DROPs pe Hype), la fel ca Chat | Photos | Map
// din squad (squad-view-switch.tsx): pastila lime alunecă la tap, nu abia când vine pagina nouă de pe server;
// aria-current rămâne pe ce arată pagina de fapt.
function TwoViews({ first, views, pill }: { first: boolean; views: [View, View]; pill: string }) {
  const [picked, setPicked] = useState(first);
  // înapoi / înainte din browser: pastila urmează pagina
  const [shown, setShown] = useState(first);
  if (shown !== first) {
    setShown(first);
    setPicked(first);
  }

  return (
    <nav aria-label="View" className="grid grid-cols-2 rounded-full border border-snow/20 p-1">
      {views.map(({ href, label, Icon }, i) => {
        const on = (i === 0) === first;
        const lit = (i === 0) === picked;
        return (
          <Link
            key={label}
            href={href}
            aria-current={on ? "page" : undefined}
            // cmd-click deschide alt tab: pagina asta nu se schimbă, deci nici pastila
            onClick={(e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && setPicked(i === 0)}
            className={`relative flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-chip transition-colors duration-250 ${lit ? "text-ink" : "text-snow"}`}
          >
            {lit && <motion.span layoutId={pill} aria-hidden className="absolute inset-0 rounded-full bg-lime" transition={enter} />}
            <Icon size={16} aria-hidden className="relative" />
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

// Feed-ul de poze e prima vedere (Friends e în bara de jos din 13 dec, 01:50), People e la ?view=people.
export function FriendViewSwitch({ photos }: { photos: boolean }) {
  return (
    <TwoViews
      first={photos}
      pill="friend-view-pill"
      views={[
        { href: "/friends", label: "Photos", Icon: Camera },
        { href: "/friends?view=people", label: "People", Icon: Users },
      ]}
    />
  );
}

// Provocarea serii e prima vedere, montajele AI ale tuturor serilor sunt la ?view=drops
export function HypeViewSwitch({ challenge }: { challenge: boolean }) {
  return (
    <TwoViews
      first={challenge}
      pill="hype-view-pill"
      views={[
        { href: "/hype", label: "Challenge", Icon: Zap },
        { href: "/hype?view=drops", label: "DROPs", Icon: Clapperboard },
      ]}
    />
  );
}
