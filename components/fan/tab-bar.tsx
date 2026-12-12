// mock: înlocuiește cu components/brand/tab-bar (Design+Pitch)
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Flame, MapPin, User, Users } from "lucide-react";

const tabs = [
  { href: "/discover", label: "Discover", Icon: Compass },
  { href: "/squads", label: "Squads", Icon: Users },
  { href: "/live", label: "Live", Icon: MapPin },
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
            className={`flex min-w-14 flex-col items-center gap-1 text-tab ${active ? "font-bold text-snow" : "text-snow/60"}`}
          >
            <span
              className={`flex h-8 w-14 items-center justify-center rounded-tile transition-colors duration-150 motion-reduce:transition-none ${active ? "bg-lime text-ink" : ""}`}
            >
              <Icon size={20} aria-hidden />
            </span>
            {label}
          </Link>
        );
      })}
    </nav>
  );
}
