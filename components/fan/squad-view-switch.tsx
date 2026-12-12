"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Camera, MessageCircle } from "lucide-react";
import { enter } from "@/components/fan/motion";

// Chat | Photos pe pagina squad-ului. Pastila lime alunecă la tap, nu abia când vine pagina nouă de pe server
// (pe Wi-Fi-ul sălii durează); aria-current rămâne pe ce arată pagina de fapt
export function SquadViewSwitch({ squadId, photos }: { squadId: string; photos: boolean }) {
  const [picked, setPicked] = useState(photos);
  // înapoi / înainte din browser: pastila urmează pagina
  const [shown, setShown] = useState(photos);
  if (shown !== photos) {
    setShown(photos);
    setPicked(photos);
  }

  return (
    <nav aria-label="View" className="grid grid-cols-2 rounded-full border border-snow/20 p-1">
      {[
        { href: `/squads/${squadId}` as const, label: "Chat", Icon: MessageCircle, on: !photos, lit: !picked },
        { href: `/squads/${squadId}?view=photos` as const, label: "Photos", Icon: Camera, on: photos, lit: picked },
      ].map(({ href, label, Icon, on, lit }) => (
        <Link
          key={label}
          href={href}
          aria-current={on ? "page" : undefined}
          // cmd-click deschide alt tab: pagina asta nu se schimbă, deci nici pastila
          onClick={(e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && setPicked(label === "Photos")}
          className={`relative flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-chip transition-colors duration-250 ${lit ? "text-ink" : "text-snow"}`}
        >
          {lit && <motion.span layoutId="squad-view-pill" aria-hidden className="absolute inset-0 rounded-full bg-lime" transition={enter} />}
          <Icon size={16} aria-hidden className="relative" />
          <span className="relative">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
