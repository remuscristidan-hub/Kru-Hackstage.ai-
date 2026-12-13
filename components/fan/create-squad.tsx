"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState, type FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { JoinCelebration } from "@/components/fan/join-celebration";
import { SquadName } from "@/components/fan/squad-name";
import { addToEvent, SignInNeeded } from "@/hooks/use-join-squad";
import {
  cleanSquadName,
  SQUAD_DEFAULT_SIZE,
  SQUAD_MAX_VIBES,
  SQUAD_NAME_MAX,
  SQUAD_SIZES,
  SQUAD_VIBES,
  squadNameProblem,
} from "@/lib/db/squad-rules";

// aceleași câmpuri ca în fluxul de cont (account-flow.tsx)
const FIELD = "h-12 rounded-input border-snow bg-snow px-4 text-base text-ink";
const ERROR = "text-body font-semibold text-pink";
const chip = (on: boolean) =>
  `flex min-h-11 shrink-0 items-center rounded-full border px-4 text-chip transition-colors duration-250 ${on ? "border-transparent bg-lime text-ink" : "border-snow/20"}`;

type Created = { squad_id: string; name: string; artist_name: string | null };
type Problem = { field: "name" | "form"; message: string };

// Fanul își face singur un squad la seara asta (POST /api/squads, contracte.md): numele, câți intră și până la 3 vibe-uri,
// cu cardul squad-ului desenat live deasupra, exact cum îl vor vedea ceilalți în Discover. După 201, fanul intră în el
// ca la un join obișnuit (addToEvent), apoi animația de join și /drop
export function CreateSquad({ eventId, eventLabel }: { eventId: string; eventLabel: string }) {
  const router = useRouter();
  const [name, setName] = useState("");
  const [size, setSize] = useState<number>(SQUAD_DEFAULT_SIZE);
  const [vibes, setVibes] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  // squad-ul pe care fanul l-a făcut deja la seara asta (409 already_created): un link spre el
  const [existing, setExisting] = useState<{ id: string; name: string } | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  const toDrop = useCallback(() => router.push("/drop"), [router]);
  const clean = cleanSquadName(name);
  const full = vibes.length >= SQUAD_MAX_VIBES;

  const toggleVibe = (vibe: string) =>
    setVibes((cur) => (cur.includes(vibe) ? cur.filter((v) => v !== vibe) : cur.length >= SQUAD_MAX_VIBES ? cur : [...cur, vibe]));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    const nameProblem = squadNameProblem(clean);
    if (nameProblem) return setProblem({ field: "name", message: nameProblem });
    setPending(true);
    setProblem(null);
    setExisting(null);
    try {
      const res = await fetch("/api/squads", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ event_id: eventId, name: clean, max_members: size, vibe_tags: vibes }),
      });
      const body = (await res.json().catch(() => ({}))) as Partial<Created> & { reason?: string; error?: string; squad_id?: string; name?: string };
      if (res.status === 201 && body.squad_id && body.name) {
        // primul membru e chiar el; dacă intrarea pică, squad-ul există deja și „already_created” îl trimite acolo
        await addToEvent({ squadId: body.squad_id, eventId, squadName: body.name, artistName: body.artist_name ?? null });
        router.prefetch("/drop");
        setCreated(body.name);
        return;
      }
      if (res.status === 401 || body.reason === "account_required") return router.push("/account?signin=1");
      if (body.reason === "name_taken") return setProblem({ field: "name", message: "That name is taken at this night. Try another." });
      if (body.reason === "name_invalid") return setProblem({ field: "name", message: body.error ?? "Check the name." });
      if (body.reason === "already_created" && body.squad_id && body.name) {
        setExisting({ id: body.squad_id, name: body.name });
        return setProblem({ field: "form", message: `You already made ${body.name} for this night.` });
      }
      if (body.reason === "event_over") return setProblem({ field: "form", message: "This night is over." });
      setProblem({ field: "form", message: "Couldn't create the squad. Try again." });
    } catch (err) {
      if (err instanceof SignInNeeded) return router.push("/account?signin=1");
      setProblem({ field: "form", message: "Couldn't create the squad. Check your connection and try again." });
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-6" noValidate>
      {created && <JoinCelebration squadName={created} onDone={toDrop} />}

      {/* cardul erou al ecranului: squad-ul cum îl vor vedea ceilalți în Discover, desenat cât scrie fanul */}
      <section aria-label="Preview" className="flex animate-rise flex-col gap-3 rounded-card bg-pink p-5 text-black">
        <p className="text-label uppercase">{eventLabel}</p>
        <SquadName name={clean || "Your squad"} />
        <p className="text-body-lg tabular-nums">
          1 of {size} in · {size - 1} {size - 1 === 1 ? "spot" : "spots"} open
        </p>
        {vibes.length > 0 && (
          <ul className="flex flex-wrap gap-2">
            {vibes.map((vibe) => (
              <li key={vibe} className="animate-pop rounded-full border border-black px-3 py-1.5 text-chip">
                {vibe}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-col gap-2">
        <span className="flex items-baseline justify-between gap-3">
          <label htmlFor="squad-name" className="text-label text-snow/70 uppercase">
            Squad name
          </label>
          <span aria-hidden className="text-body-sm text-snow/70 tabular-nums">
            {clean.length}/{SQUAD_NAME_MAX}
          </span>
        </span>
        <Input
          id="squad-name"
          className={FIELD}
          value={name}
          onChange={(e) => (setName(e.target.value), problem?.field === "name" && setProblem(null))}
          autoCapitalize="words"
          autoComplete="off"
          placeholder="e.g. Neon Wolves"
          maxLength={SQUAD_NAME_MAX + 8}
          aria-invalid={problem?.field === "name" ? true : undefined}
          aria-describedby={problem?.field === "name" ? "squad-name-error" : undefined}
        />
        {problem?.field === "name" && (
          <p key={problem.message} id="squad-name-error" role="alert" className={`${ERROR} animate-shake`}>
            {problem.message}
          </p>
        )}
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-label text-snow/70 uppercase">How many in the squad</legend>
        <div className="flex gap-2">
          {SQUAD_SIZES.map((n) => (
            <button key={n} type="button" aria-pressed={size === n} onClick={() => setSize(n)} className={`${chip(size === n)} tabular-nums`}>
              {n}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-label text-snow/70 uppercase">
          Vibe · up to {SQUAD_MAX_VIBES}
        </legend>
        <div className="flex flex-wrap gap-2">
          {SQUAD_VIBES.map((vibe) => {
            const on = vibes.includes(vibe);
            return (
              <button
                key={vibe}
                type="button"
                aria-pressed={on}
                aria-disabled={!on && full ? true : undefined}
                onClick={() => toggleVibe(vibe)}
                className={`${chip(on)} ${!on && full ? "opacity-30" : ""}`}
              >
                {vibe}
              </button>
            );
          })}
        </div>
      </fieldset>

      {problem?.field === "form" && (
        <p key={problem.message} role="alert" className={`${ERROR} animate-shake`}>
          {problem.message}
        </p>
      )}
      {existing && (
        <Link href={`/join/${existing.id}`} className={outlineButton}>
          Go to {existing.name}
        </Link>
      )}
      <button type="submit" className={primaryButton} disabled={pending}>
        {pending ? "Creating…" : "Create squad"}
      </button>
    </form>
  );
}
