"use client";

import { Crown } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DuelCard } from "@/components/fan/battle-duel";
import { Points } from "@/components/fan/battle-points";
import { CountUp } from "@/components/fan/count-up";
import { findDuel, POINTS_PER_CLIP, POINTS_PER_WIN } from "@/components/fan/duel";
import { initials } from "@/components/fan/initials";
import { enter, exit, staggerDelay } from "@/components/fan/motion";
import { SquadName } from "@/components/fan/squad-name";
import { useFanProfile } from "@/hooks/use-join-squad";
import { useSoloPoints, useSquadPoints } from "@/hooks/use-squad-points";

const AVATAR_COLORS = ["bg-lime text-ink", "bg-pink text-black", "bg-snow text-ink"];
// culoarea vine din id, nu din poziție: când rândurile își schimbă locul, avatarul nu-și schimbă culoarea din mers
const avatarColor = (id: string) => AVATAR_COLORS[[...id].reduce((sum, c) => sum + c.charCodeAt(0), 0) % AVATAR_COLORS.length];

// Un rând din clasament. La un poll cu alt clasament rândurile alunecă la locul nou (layout), iar punctele sar (Points).
// Intrarea pe rând rulează pe div, nu pe li: transform-ul animației CSS l-ar suprascrie pe cel de layout
function BoardRow({ id, index, rank, name, mine, points, children }: {
  id: string;
  index: number;
  rank: number;
  name: string;
  mine: boolean;
  points: number;
  children: ReactNode;
}) {
  // întârzierea de intrare rămâne cea de la prima afișare: un rând mutat mai jos nu trebuie să mai aștepte
  const [enterIndex] = useState(index);
  return (
    <motion.li layout="position" transition={enter} aria-current={mine ? "true" : undefined}>
      <div
        style={{ animationDelay: `${staggerDelay(enterIndex) + 0.1}s` }}
        className={`flex min-h-14 animate-rise items-center gap-3 rounded-tile border px-4 py-2 ${mine ? "border-lime bg-ink" : "border-pink"}`}
      >
        <span className="w-6 font-display text-title-sm tabular-nums">{rank}</span>
        <Avatar className="size-11">
          <AvatarFallback className={`font-bold ${avatarColor(id)}`}>{initials(name)}</AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col">{children}</div>
        <Points value={points} className="font-display text-title-sm" />
      </div>
    </motion.li>
  );
}

// Fanii care filmează fără squad (contract „DROP solo”): ascuns cât nu e niciunul.
// shortcut: o eroare îl ascunde în loc s-o anunțe; clasamentul de squad-uri de deasupra arată deja pierderea conexiunii
export function SoloLeaderboard({ eventId }: { eventId: string }) {
  const { rows } = useSoloPoints(eventId);
  const profile = useFanProfile();
  if (!rows?.length) return null;

  return (
    <section aria-labelledby="solo-title" className="flex flex-col gap-2">
      <h2 id="solo-title" className="text-label text-snow/70 uppercase">
        Solo leaderboard
      </h2>
      <ol className="flex flex-col gap-2">
        {rows.map((row, i) => {
          const mine = row.profileId === profile?.profileId;
          const rank = 1 + rows.filter((r) => r.points > row.points).length;
          return (
            <BoardRow key={row.profileId} id={row.profileId} index={i} rank={rank} name={row.handle} mine={mine} points={row.points}>
              <span className="truncate font-bold">
                {row.handle}
                {mine && <span className="text-body-sm text-lime"> · You</span>}
              </span>
            </BoardRow>
          );
        })}
      </ol>
    </section>
  );
}

export function Leaderboard({ eventId }: { eventId: string }) {
  const { rows, error } = useSquadPoints(eventId);
  const profile = useFanProfile();

  if (error && !rows) {
    // useSquadPoints reîncearcă singur la 5 s, deci fanul nu are ce apăsa
    return (
      <p role="alert" className="text-body font-semibold text-pink">
        Couldn&apos;t load the leaderboard. Retrying…
      </p>
    );
  }

  if (!rows) {
    return (
      <div className="flex flex-col gap-2" aria-busy>
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-14 rounded-tile bg-snow/12" />
        ))}
      </div>
    );
  }

  const [leader] = rows;
  const duel = findDuel(rows, profile?.squadId);
  // la egalitate, același loc: două squad-uri cu 0 puncte nu sunt pe 2 și 3
  const rankOf = (points: number) => rows.findIndex((r) => r.points === points) + 1;

  return (
    <>
      {leader && leader.points > 0 && (
        <section className="flex animate-fade-in flex-col gap-3 rounded-card bg-pink p-5 text-black">
          <p className="flex items-center gap-2 text-label uppercase">
            <Crown size={16} aria-hidden />
            Leading tonight
          </p>
          {/* alt lider: numele vechi pleacă în sus, cel nou vine de jos */}
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={leader.squadId}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12, transition: exit }}
              transition={enter}
            >
              <SquadName name={leader.name} />
            </motion.div>
          </AnimatePresence>
          <p className="text-body-lg">
            <CountUp value={leader.points} from={0} /> points
          </p>
        </section>
      )}

      {duel && (
        <>
          <DuelCard duel={duel} rank={rankOf(duel.mine.points)} />
          {/* fan_points: fiecare membru al squad-ului de pe primul loc primește +50 la punctele lui (contracte.md) */}
          <p className="text-body-sm text-snow/70">Top squad right now: +{POINTS_PER_WIN} points for every member</p>
        </>
      )}

      <section aria-labelledby="leaderboard-title" className="flex flex-col gap-2">
        <h2 id="leaderboard-title" className="text-label text-snow/70 uppercase">
          Squad leaderboard
        </h2>
        {error && (
          <p role="status" className="animate-fade-in text-body-sm text-snow/70">
            Connection lost. Points update when it&apos;s back.
          </p>
        )}
        <ol className="flex flex-col gap-2">
          {rows.map((row, i) => {
            const mine = row.squadId === profile?.squadId;
            const clips = row.points / POINTS_PER_CLIP;
            return (
              <BoardRow key={row.squadId} id={row.squadId} index={i} rank={rankOf(row.points)} name={row.name} mine={mine} points={row.points}>
                <span className="truncate font-bold">{row.name}</span>
                <span className="text-body-sm text-snow/70">
                  <CountUp value={clips} /> {clips === 1 ? "clip" : "clips"}
                  {mine && <span className="font-bold text-lime"> · Your squad</span>}
                </span>
              </BoardRow>
            );
          })}
        </ol>
      </section>
    </>
  );
}
