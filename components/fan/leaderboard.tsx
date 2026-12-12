"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { DEMO_SQUADS } from "@/components/fan/demo-squads";
import { SquadName } from "@/components/fan/squad-name";
import { useFanProfile } from "@/hooks/use-join-squad";
import { useSquadPoints } from "@/hooks/use-squad-points";

const AVATAR_COLORS = ["bg-lime text-ink", "bg-pink text-ink", "bg-snow text-ink"];

const initials = (name: string) =>
  name
    .split(" ")
    .slice(0, 2)
    .map((word) => word[0])
    .join("");

export function Leaderboard() {
  const { rows, error } = useSquadPoints();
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

  return (
    <>
      {leader && (
        <section className="flex flex-col gap-3 rounded-card bg-pink p-5 text-ink">
          <p className="text-label uppercase">Leading tonight</p>
          <SquadName name={DEMO_SQUADS[leader.squadId] ?? "Squad"} />
          <p className="text-body-lg">{leader.points} points</p>
        </section>
      )}

      <section aria-labelledby="leaderboard-title" className="flex flex-col gap-2">
        <h2 id="leaderboard-title" className="text-label text-snow/70 uppercase">
          Squad leaderboard
        </h2>
        <ol className="flex flex-col gap-2">
          {rows.map((row, i) => {
            const name = DEMO_SQUADS[row.squadId] ?? "Squad";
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
                    {row.points / 10} clips{mine ? " · Your squad" : ""}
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
