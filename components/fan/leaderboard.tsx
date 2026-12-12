"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { findDuel } from "@/components/fan/duel";
import { initials } from "@/components/fan/initials";
import { SquadName } from "@/components/fan/squad-name";
import { useFanProfile } from "@/hooks/use-join-squad";
import { useSquadPoints } from "@/hooks/use-squad-points";

const AVATAR_COLORS = ["bg-lime text-ink", "bg-pink text-ink", "bg-snow text-ink"];

export function Leaderboard({ eventId }: { eventId: string }) {
  const { rows, error } = useSquadPoints(eventId);
  const profile = useFanProfile();

  if (error && !rows) {
    return <p role="alert" className="text-body font-semibold text-pink">Couldn&apos;t load the leaderboard.</p>;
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

  return (
    <>
      {leader && leader.points > 0 && (
        <section className="flex flex-col gap-3 rounded-card bg-pink p-5 text-ink">
          <p className="text-label uppercase">Leading tonight</p>
          <SquadName name={leader.name} />
          <p className="text-body-lg">{leader.points} points</p>
        </section>
      )}

      {duel && (
        <section aria-labelledby="duel-title" className="flex flex-col gap-3 rounded-card bg-ink p-5">
          <h2 id="duel-title" className="text-label text-snow/70 uppercase">
            Squad vs squad
          </h2>
          <div className="flex items-end justify-between gap-3">
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-bold">{duel.mine.name}</span>
              <span className="font-display text-display-lg text-lime">{duel.mine.points}</span>
            </div>
            <span className="pb-3 text-label text-snow/70 uppercase">vs</span>
            <div className="flex min-w-0 flex-col items-end">
              <span className="truncate font-bold">{duel.rival.name}</span>
              <span className="font-display text-display-lg">{duel.rival.points}</span>
            </div>
          </div>
          <p className="text-body-lg" aria-live="polite">
            {duel.line}
          </p>
        </section>
      )}

      <section aria-labelledby="leaderboard-title" className="flex flex-col gap-2">
        <h2 id="leaderboard-title" className="text-label text-snow/70 uppercase">
          Squad leaderboard
        </h2>
        <ol className="flex flex-col gap-2">
          {rows.map((row, i) => {
            const { name } = row;
            const mine = row.squadId === profile?.squadId;
            return (
              <li key={row.squadId} className="flex min-h-14 items-center gap-3 rounded-tile border border-pink px-4 py-2">
                <span className="w-6 font-display text-title-sm">{i + 1}</span>
                <Avatar className="size-11">
                  <AvatarFallback className={`font-bold ${AVATAR_COLORS[i % AVATAR_COLORS.length]}`}>
                    {initials(name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-bold">{name}</span>
                  <span className="text-body-sm text-snow/70">
                    {row.points / 10} {row.points === 10 ? "clip" : "clips"}{mine ? " · Your squad" : ""}
                  </span>
                </div>
                <span className="font-display text-title-sm">{row.points}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
