"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "motion/react";
import { ChevronRight, Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/components/fan/initials";
import { slow } from "@/components/fan/motion";

const delay = (ms: number) => ({ animationDelay: `${ms}ms` });

// Capul ecranului Me: inelul lime se desenează în jurul pozei, apoi numele urcă pe rând.
// Se randează doar după hidratare (profilul vine din localStorage), deci motion poate porni de la pathLength 0
export function ProfileHeader({
  nickname,
  fullName,
  squad,
  photo,
  onPhotoBroken,
}: {
  nickname: string;
  fullName: string | null;
  squad: { id: string; name: string | null } | null;
  photo: string | null;
  onPhotoBroken: () => void;
}) {
  // pathLength și opacitatea nu le oprește MotionConfig: la reduced motion inelul și poza sunt direct pe loc
  const reduce = useReducedMotion();

  return (
    <header className="flex items-center gap-4">
      <span className="relative flex size-26 shrink-0 items-center justify-center">
        <svg viewBox="0 0 104 104" aria-hidden className="absolute inset-0 size-full -rotate-90">
          <circle cx="52" cy="52" r="50" strokeWidth="2" className="fill-none stroke-snow/12" />
          <motion.circle
            cx="52"
            cy="52"
            r="50"
            strokeWidth="3"
            strokeLinecap="round"
            className="fill-none stroke-lime"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={slow}
          />
        </svg>
        <motion.span initial={reduce ? false : { opacity: 0, scale: 0.85 }} animate={{ opacity: 1, scale: 1 }} transition={slow}>
          <Avatar className="size-22">
            {photo && <AvatarImage src={photo} alt="" onLoadingStatusChange={(status) => status === "error" && onPhotoBroken()} />}
            <AvatarFallback className="bg-lime font-bold text-ink">
              <span className="font-display text-display-sm">{initials(nickname)}</span>
            </AvatarFallback>
          </Avatar>
        </motion.span>
      </span>

      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        {/* @username-ul nu se taie: are până la 24 de caractere fără spații, deci se rupe pe două rânduri la 360 px */}
        <span style={delay(100)} className="line-clamp-2 w-full animate-rise font-display text-title break-all">
          <span className="text-pink">@</span>
          {nickname}
        </span>
        {fullName && (
          <span style={delay(150)} className="w-full animate-rise truncate text-body text-snow/70">
            {fullName}
          </span>
        )}
        <span style={delay(200)} className="max-w-full animate-rise">
          {squad ? (
            <Link
              href={`/squads/${squad.id}`}
              className="flex min-h-11 max-w-full items-center gap-2 rounded-full bg-ink pr-3 pl-4 text-chip transition-transform duration-150 ease-out active:scale-97"
            >
              <Users size={16} aria-hidden className="shrink-0 text-lime" />
              <span className="truncate">{squad.name}</span>
              <ChevronRight size={16} aria-hidden className="shrink-0 text-snow/70" />
            </Link>
          ) : (
            <span className="flex min-h-11 items-center rounded-full border border-snow/20 px-4 text-chip">Filming solo</span>
          )}
        </span>
      </div>
    </header>
  );
}

// aceeași formă ca header-ul, cât se citește profilul
export function ProfileHeaderSkeleton() {
  return (
    <div className="flex items-center gap-4" aria-hidden>
      <div className="size-26 shrink-0 rounded-full bg-snow/12" />
      <div className="flex flex-1 flex-col gap-2">
        <div className="h-7.5 w-40 rounded-sticker bg-snow/12" />
        <div className="h-11 w-32 rounded-full bg-snow/12" />
      </div>
    </div>
  );
}
