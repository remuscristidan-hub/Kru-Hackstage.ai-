"use client";

import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { findDuel, POINTS_PER_CLIP } from "@/components/fan/duel";
import { initials } from "@/components/fan/initials";
import { SquadName } from "@/components/fan/squad-name";
import { useFanProfile } from "@/hooks/use-join-squad";
import { useSoloPoints, useSquadPoints } from "@/hooks/use-squad-points";

const AVATAR_COLORS = ["bg-lime text-ink", "bg-pink text-black", "bg-snow text-ink"];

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
            <li
              key={row.profileId}
              aria-current={mine ? "true" : undefined}
              className={`flex min-h-14 items-center gap-3 rounded-tile border border-pink px-4 py-2 ${mine ? "bg-ink" : ""}`}
            >
              <span className="w-6 font-display text-title-sm tabular-nums">{rank}</span>
              <Avatar className="size-11">
                <AvatarFallback className={`font-bold ${AVATAR_COLORS[i % AVATAR_COLORS.length]}`}>{initials(row.handle)}</AvatarFallback>
              </Avatar>
              <span className="min-w-0 flex-1 truncate font-bold">
                {row.handle}
                {mine && <span className="text-body-sm text-lime"> · You</span>}
              </span>
              <span className="font-display text-title-sm tabular-nums">{row.points}</span>
            </li>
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

  return (
    <>
      {leader && leader.points > 0 && (
        <section className="flex flex-col gap-3 rounded-card bg-pink p-5 text-black">
          <p className="text-label uppercase">Leading tonight</p>
          <SquadName name={leader.name} />
          <p className="text-body-lg tabular-nums">{leader.points} points</p>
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
              <span className="font-display text-display-lg text-lime tabular-nums">{duel.mine.points}</span>
            </div>
            <span className="pb-3 text-label text-snow/70 uppercase">vs</span>
            <div className="flex min-w-0 flex-col items-end">
              <span className="truncate font-bold">{duel.rival.name}</span>
              <span className="font-display text-display-lg tabular-nums">{duel.rival.points}</span>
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
        {error && (
          <p role="status" className="text-body-sm text-snow/70">
            Connection lost. Points update when it&apos;s back.
          </p>
        )}
        <ol className="flex flex-col gap-2">
          {rows.map((row, i) => {
            const { name } = row;
            const mine = row.squadId === profile?.squadId;
            // la egalitate, același loc: două squad-uri cu 0 puncte nu sunt pe 2 și 3
            const rank = rows.findIndex((r) => r.points === row.points) + 1;
            const clips = row.points / POINTS_PER_CLIP;
            return (
              <li
                key={row.squadId}
                aria-current={mine ? "true" : undefined}
                className={`flex min-h-14 items-center gap-3 rounded-tile border border-pink px-4 py-2 ${mine ? "bg-ink" : ""}`}
              >
                <span className="w-6 font-display text-title-sm tabular-nums">{rank}</span>
                <Avatar className="size-11">
                  <AvatarFallback className={`font-bold ${AVATAR_COLORS[i % AVATAR_COLORS.length]}`}>
                    {initials(name)}
                  </AvatarFallback>
                </Avatar>
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate font-bold">{name}</span>
                  <span className="text-body-sm text-snow/70">
                    {clips} {clips === 1 ? "clip" : "clips"}
                    {mine && <span className="font-bold text-lime"> · Your squad</span>}
                  </span>
                </div>
                <span className="font-display text-title-sm tabular-nums">{row.points}</span>
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
