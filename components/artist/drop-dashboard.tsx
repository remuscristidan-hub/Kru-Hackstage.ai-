"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Film, Plus, UserRound } from "lucide-react";
import { NightSwitch, SignOutButton, type ArtistNight } from "@/components/artist/artist-bar";
import { ArtistPin } from "@/components/artist/artist-pin";
import { DropButton } from "@/components/artist/drop-button";
import { DropStage } from "@/components/artist/drop-stage";
import { FloatBump } from "@/components/artist/float-bump";
import { CountUp } from "@/components/fan/count-up";
import { initials } from "@/components/fan/initials";
import { enter, staggerDelay } from "@/components/fan/motion";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useDropStage, type DropStats, type StageLink, type StagePhase } from "@/hooks/use-drop-stage";
import { useSoloPoints, useSquadPoints } from "@/hooks/use-squad-points";

const LIVE: StagePhase[] = ["countdown", "recording", "collecting"];

const HINTS: Record<StagePhase | "starting", string> = {
  idle: "Every phone films the same 15 seconds.",
  starting: "Starting…",
  countdown: "The DROP is live.",
  recording: "The DROP is live.",
  collecting: "The DROP is live.",
  editing: "The AI is cutting the clip.",
  ready: "Press again for the next DROP.",
  failed: "Press again for a new DROP.",
};

const PILL =
  "flex min-h-11 shrink-0 items-center gap-2 rounded-full border border-pink px-4 text-chip transition-transform duration-150 ease-out active:scale-97";

// artistul cu cont (contracte.md, „Artiștii cu cont”): serile lui, pagina lui publică; fără el, dashboard-ul demo
export type DashboardAccount = { handle: string; nights: ArtistNight[] };

// Dashboard-ul artistului (contracte.md, Ghid §2): desktop 1440, dar încape și la 1280 × 720 pe proiector, cu scena fără scroll
export function DropDashboard({
  eventId,
  artistName,
  eventLabel,
  account,
}: {
  eventId: string;
  artistName: string;
  eventLabel: string | null;
  account?: DashboardAccount;
}) {
  const stage = useDropStage(eventId);
  // leaderboard-ul se recitește la fiecare clip nou (squad_points e view, fără realtime)
  const points = useSquadPoints(eventId, stage.version);
  const solo = useSoloPoints(eventId, stage.version);
  const live = LIVE.includes(stage.phase);
  const squadRows = points.rows?.map((r) => ({ id: r.squadId, name: r.name, points: r.points })) ?? null;
  // primii 3, ca dreapta să încapă la 720 px; fără fani solo (sau fără view, înainte de migrație) nu apare deloc
  const soloRows = solo.rows?.slice(0, 3).map((r) => ({ id: r.profileId, name: r.handle, points: r.points })) ?? [];
  const hint = HINTS[stage.starting ? "starting" : stage.phase];

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-7">
      <header className="flex items-center justify-between gap-6">
        <div className="flex min-w-0 items-baseline gap-4">
          {/* mock: înlocuiește cu components/brand/Wordmark */}
          <span className="font-display text-display-sm">
            kru<span className="text-pink">.</span>
          </span>
          {account ? (
            <NightSwitch nights={account.nights} current={eventId} disabled={live || stage.starting} />
          ) : (
            eventLabel && <span className="truncate text-label text-snow/70 uppercase">{eventLabel}</span>
          )}
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {account ? (
            <>
              <Link href="/artist/nights/new" className={PILL}>
                <Plus size={16} aria-hidden />
                New night
              </Link>
              {/* tab nou, ca la „Your drops”: dashboard-ul rămâne pe proiector */}
              <Link href={`/a/${account.handle}`} target="_blank" rel="noopener" className={PILL}>
                <UserRound size={16} aria-hidden />
                Your page
              </Link>
            </>
          ) : (
            <Link href="/artist/join" className={PILL}>
              I&apos;m an artist
            </Link>
          )}
          {/* tab nou: dashboard-ul (și un DROP în curs) rămâne deschis pe proiector */}
          <Link href="/artist/drops" target="_blank" rel="noopener" className={PILL}>
            <Film size={16} aria-hidden />
            Your drops
          </Link>
          {live && (
            // mock: înlocuiește cu components/brand/LiveBadge. Punctul bate în ritmul pulse-ului DROP
            <span className="flex animate-pop items-center gap-2 rounded-full bg-pink px-3.5 py-2 text-chip font-bold text-black">
              <span aria-hidden className="size-2 animate-beat rounded-full bg-black" />
              LIVE
            </span>
          )}
          {/* fără poză până vine photo_path (Ghid §2): inițiale */}
          <Avatar className="size-11">
            <AvatarFallback className="bg-lime font-bold text-ink">{initials(artistName)}</AvatarFallback>
          </Avatar>
          <h1 className="font-display text-title-sm">{artistName}</h1>
          {account && <SignOutButton />}
        </div>
      </header>

      <div className="grid flex-1 gap-6 lg:grid-cols-[410fr_539fr_363fr]">
        <div className="flex flex-col gap-6">
          <ReadyToFilm count={stage.ready} link={stage.link} />
          {/* overflow-hidden: unda de la apăsarea pe DROP rămâne în cardul ei */}
          <section
            aria-label="Start the DROP"
            className="flex flex-1 flex-col items-center justify-center gap-6 overflow-hidden rounded-card border border-pink p-6"
          >
            <DropButton onClick={stage.start} disabled={live || stage.starting} />
            {stage.pinNeeded && <ArtistPin onSave={stage.savePin} />}
            {/* key: o eroare nouă tremură din nou; un text nou de stare intră cu fade */}
            {stage.startError ? (
              <p key={stage.startError} role="alert" className="animate-shake text-center text-body-lg font-semibold text-pink">
                {stage.startError}
              </p>
            ) : (
              <p key={hint} className="animate-fade-in text-center text-body-lg text-snow/70">
                {hint}
              </p>
            )}
          </section>
        </div>

        <DropStage
          phase={stage.phase}
          secondsLeft={stage.secondsLeft}
          collected={stage.collected}
          clips={stage.clips}
          edit={stage.edit}
          dropId={stage.dropId}
          endError={stage.endError}
          onRetryEnd={stage.retryEnd}
          onPinNeeded={stage.needPin}
        />

        <div className="flex flex-col gap-6">
          <Leaderboard title="Squad leaderboard" rows={squadRows} error={points.error} />
          {soloRows.length > 0 && <Leaderboard title="Solo leaderboard" rows={soloRows} error={false} />}
          {stage.phase === "ready" && stage.stats && <Summary stats={stage.stats} />}
        </div>
      </div>
    </main>
  );
}

// KpiCard „Fans ready to film” (Fluxul DROP, pasul 2): cardul erou al ecranului, crește când juriul scanează QR-ul
function ReadyToFilm({ count, link }: { count: number; link: StageLink }) {
  return (
    <section aria-labelledby="ready-title" className="flex flex-col gap-2 rounded-card bg-pink p-6 text-black">
      <h2 id="ready-title" className="flex items-center gap-2 text-label uppercase">
        {/* bate doar cât canalul e viu: un punct care pulsează pe o conexiune picată ar minți */}
        <span aria-hidden className={`size-2 rounded-full ${link === "live" ? "animate-beat bg-black" : "bg-black/40"}`} />
        Fans ready to film
      </h2>
      {/* KpiCard (componente.md): cifra display-lg; cu display-xl coloana nu mai încape la 720 px înălțime.
          Fiecare fan nou lasă un „+1”, ca juriul să vadă cum crește sala. Bump-ul există doar peste 0: prima sincronizare
          și cea de după o reconectare (0, apoi toată sala) aduc fanii care erau deja acolo, nu fani noi */}
      <p className="relative self-start font-display text-display-lg">
        <CountUp value={count} from={0} />
        {count > 0 && <FloatBump value={count} className="top-0 left-full ml-2 text-title" />}
      </p>
      <p aria-live="polite" className="text-body font-semibold">
        {link === "lost" ? "Connection lost. Reconnecting…" : link === "connecting" ? "Connecting…" : "On the DROP screen with the camera on"}
      </p>
    </section>
  );
}

type BoardRow = { id: string; name: string; points: number };

function Leaderboard({ title, rows, error }: { title: string; rows: BoardRow[] | null; error: boolean }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3 rounded-card border border-pink p-6">
      <h2 className="text-label text-snow/70 uppercase">{title}</h2>
      {error && !rows ? (
        <p role="alert" className="text-body font-semibold text-pink">
          Couldn&apos;t load the leaderboard. Retrying…
        </p>
      ) : !rows ? (
        <div aria-hidden className="flex flex-col gap-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 rounded-tile bg-snow/12" />
          ))}
        </div>
      ) : (
        <ol className="flex flex-col gap-2">
          {rows.map((row, i) => (
            // la egalitate, același loc
            <LeaderRow key={row.id} row={row} rank={1 + rows.filter((r) => r.points > row.points).length} index={i} />
          ))}
        </ol>
      )}
    </section>
  );
}

// un squad care urcă alunecă la locul nou (layout), punctele urcă (CountUp) și lasă un „+10”.
// Liderul stă pe ink: când se schimbă, fundalul trece la noul lider odată cu mutarea
function LeaderRow({ row, rank, index }: { row: BoardRow; rank: number; index: number }) {
  // întârzierea intrării rămâne cea de la primul render: o mutare ulterioară nu repornește animația
  const [delay] = useState(() => staggerDelay(index) * 1000);
  const lead = rank === 1 && row.points > 0;
  return (
    <motion.li
      layout="position"
      transition={enter}
      style={{ animationDelay: `${delay}ms` }}
      className={`-mx-3 flex min-h-14 animate-rise items-center gap-3 rounded-tile px-3 transition-colors duration-250 ${lead ? "bg-ink" : ""}`}
    >
      <span className="w-6 font-display text-title-sm tabular-nums">{rank}</span>
      <Avatar className="size-11">
        <AvatarFallback className={lead ? "bg-lime font-bold text-ink" : "bg-snow font-bold text-ink"}>{initials(row.name)}</AvatarFallback>
      </Avatar>
      <span className="min-w-0 flex-1 truncate text-body-lg font-bold">{row.name}</span>
      <span className="relative font-display text-title-sm">
        <CountUp value={row.points} from={0} />
        <FloatBump value={row.points} className="right-0 bottom-full text-body font-bold text-lime" />
      </span>
    </motion.li>
  );
}

// pasul 8: rezumatul din drop_stats. Orașele doar dacă sunt > 0 (join-ul nu cere orașul)
function Summary({ stats }: { stats: DropStats }) {
  const items = [
    { label: "Clips", value: stats.clips, unit: "" },
    { label: "Squads", value: stats.squads, unit: "" },
    ...(stats.soloFans > 0 ? [{ label: "Solo", value: stats.soloFans, unit: "" }] : []),
    ...(stats.cities > 0 ? [{ label: "Cities", value: stats.cities, unit: "" }] : []),
    ...(stats.secondsToReady !== null ? [{ label: "DROP to edit", value: Math.round(stats.secondsToReady), unit: "s" }] : []),
  ];
  return (
    <section aria-labelledby="summary-title" className="flex animate-rise flex-col gap-3 rounded-card border border-pink p-6">
      <h2 id="summary-title" className="text-label text-snow/70 uppercase">
        This DROP
      </h2>
      <dl className="grid grid-cols-2 gap-4">
        {items.map((item) => (
          <div key={item.label} className="flex flex-col gap-1">
            <dt className="text-label text-snow/70 uppercase">{item.label}</dt>
            <dd className="font-display text-display-md tabular-nums">
              <CountUp value={item.value} from={0} />
              {item.unit}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
