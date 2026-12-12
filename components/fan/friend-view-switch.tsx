"use client";

import Link from "next/link";
import { useState } from "react";
import { motion } from "motion/react";
import { Camera, Users } from "lucide-react";
import { enter } from "@/components/fan/motion";

// Photos | People pe pagina de prieteni, la fel ca Chat | Photos | Map din squad (squad-view-switch.tsx): pastila lime
// alunecă la tap, nu abia când vine pagina nouă de pe server; aria-current rămâne pe ce arată pagina de fapt.
// Feed-ul de poze e prima vedere (Friends e în bara de jos din 13 dec, 01:50), People e la ?view=people.
export function FriendViewSwitch({ photos }: { photos: boolean }) {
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
        { href: "/friends" as const, label: "Photos", Icon: Camera, on: photos, lit: picked },
        { href: "/friends?view=people" as const, label: "People", Icon: Users, on: !photos, lit: !picked },
      ].map(({ href, label, Icon, on, lit }) => (
        <Link
          key={label}
          href={href}
          aria-current={on ? "page" : undefined}
          // cmd-click deschide alt tab: pagina asta nu se schimbă, deci nici pastila
          onClick={(e) => !(e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) && setPicked(label === "Photos")}
          className={`relative flex min-h-11 items-center justify-center gap-2 rounded-full px-4 text-chip transition-colors duration-250 ${lit ? "text-ink" : "text-snow"}`}
        >
          {lit && <motion.span layoutId="friend-view-pill" aria-hidden className="absolute inset-0 rounded-full bg-lime" transition={enter} />}
          <Icon size={16} aria-hidden className="relative" />
          <span className="relative">{label}</span>
        </Link>
      ))}
    </nav>
  );
}
