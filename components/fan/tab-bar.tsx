// mock: înlocuiește cu components/brand/tab-bar (Design+Pitch)
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { Compass, Flame, HeartHandshake, User, Users } from "lucide-react";
import { enter } from "@/components/fan/motion";

// Live a intrat în pagina squad-ului (a treia vedere, Map); în locul lui, Friends cu feed-ul de poze (13 dec, 01:50)
const tabs = [
  { href: "/discover", label: "Discover", Icon: Compass },
  { href: "/squads", label: "Squads", Icon: Users },
  { href: "/friends", label: "Friends", Icon: HeartHandshake },
  { href: "/hype", label: "Hype", Icon: Flame },
  { href: "/me", label: "Me", Icon: User },
] as const;

export function TabBar() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 mx-auto flex h-tab-bar w-full max-w-140 items-start justify-between border-t border-pink bg-black px-6 pt-2"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      {tabs.map(({ href, label, Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`group flex min-w-14 flex-col items-center gap-1 text-tab transition-colors duration-250 ${active ? "font-bold text-snow" : "text-snow/60"}`}
          >
            <span className="relative flex h-8 w-14 items-center justify-center transition-transform duration-150 group-active:scale-90">
              {/* pastila lime alunecă de la tab-ul vechi la cel nou (layoutId); la reduced motion, MotionRoot o mută direct */}
              {active && <motion.span layoutId="tab-pill" aria-hidden className="absolute inset-0 rounded-tile bg-lime" transition={enter} />}
              <Icon size={20} aria-hidden className={`relative transition-colors duration-250 ${active ? "text-ink" : ""}`} />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
