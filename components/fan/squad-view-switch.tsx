"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Camera, MapPin, MessageCircle } from "lucide-react";
import { enter } from "@/components/fan/motion";

export type SquadView = "chat" | "photos" | "map";

// Chat | Photos | Map pe pagina squad-ului (Map = harta squad-ului cu SOS, fostul tab Live, din 13 dec, 01:50).
// Pastila lime alunecă la tap, nu abia când vine pagina nouă de pe server (pe Wi-Fi-ul sălii durează);
// aria-current rămâne pe ce arată pagina de fapt
export function SquadViewSwitch({ squadId, view }: { squadId: string; view: SquadView }) {
  const [picked, setPicked] = useState(view);
  // înapoi / înainte din browser: pastila urmează pagina
  const [shown, setShown] = useState(view);
  if (shown !== view) {
    setShown(view);
    setPicked(view);
  }

  return (
    <nav aria-label="View" className="grid grid-cols-3 rounded-full border border-snow/20 p-1">
      {[
        { key: "chat" as const, href: `/squads/${squadId}` as const, label: "Chat", Icon: MessageCircle },
        { key: "photos" as const, href: `/squads/${squadId}?view=photos` as const, label: "Photos", Icon: Camera },
        { key: "map" as const, href: `/squads/${squadId}?view=map` as const, label: "Map", Icon: MapPin },
      ].map(({ key, href, label, Icon }) => {
        const lit = picked === key;
        return (
          <Link
            key={key}
            href={href}
            aria-current={view === key ? "page" : undefined}
            // cmd-click deschide alt tab: pagina asta nu se schimbă, deci nici pastila
            onClick={(e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && setPicked(key)}
            className={`relative flex min-h-11 items-center justify-center gap-2 rounded-full px-3 text-chip transition-colors duration-250 ${lit ? "text-ink" : "text-snow"}`}
          >
            {lit && <motion.span layoutId="squad-view-pill" aria-hidden className="absolute inset-0 rounded-full bg-lime" transition={enter} />}
            <Icon size={16} aria-hidden className="relative" />
            <span className="relative">{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
