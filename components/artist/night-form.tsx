"use client";

import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Input } from "@/components/ui/input";
import { chip, ERROR, Field, FIELD } from "@/components/artist/artist-join";
import { primaryButton } from "@/components/fan/fan-button";
import { BLURB_MAX, NIGHT_KINDS, NIGHT_NAME_MAX, VENUE_MAX } from "@/lib/db/artist-rules";
import { CITIES } from "@/lib/db/cities";

// Artistul își pune seara (POST /api/events, contracte.md, „Artiștii cu cont”): apare în Discover cu „New”,
// cu el ca headliner. Data și ora sunt cele din București; serverul le trece în UTC. Fără afiș în varianta asta.
const MESSAGES: Record<string, string> = {
  name_invalid: "Give the night a name (2–60 characters).",
  venue_invalid: "Add the venue (2–60 characters).",
  city_invalid: "Pick a city from the list.",
  invalid_date: "Pick a date and time from the next two years, at least an hour from now.",
  kind_invalid: "Pick concert, club or festival.",
  blurb_invalid: `Keep the line under ${BLURB_MAX} characters.`,
  too_many_nights: "You already have 10 upcoming nights.",
  text_invalid: "Use letters, numbers and the usual punctuation.",
  mentions_artist: "Your night can't use another artist's name.",
  artist_required: "Sign in with your artist account first.",
};

// azi, în București: minimul din câmpul de dată
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bucharest" }).format(new Date());

export function NightForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [venue, setVenue] = useState("");
  const [city, setCity] = useState("București");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("21:00");
  const [kind, setKind] = useState<string>("concert");
  const [blurb, setBlurb] = useState("");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (!date) return setProblem(MESSAGES.invalid_date);
    setProblem(null);
    setPending(true);
    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ name, venue, city, date, time, kind, blurb: blurb.trim() || null }),
      });
      const body = (await res.json().catch(() => ({}))) as { event_id?: string; reason?: string };
      if (res.status !== 201 || !body.event_id) {
        setProblem(MESSAGES[body.reason ?? ""] ?? "Couldn't create the night. Try again.");
        return;
      }
      // seara nouă e direct pe scenă, gata de DROP
      router.push(`/artist?event=${body.event_id}` as Route);
      router.refresh();
    } catch {
      setProblem("Couldn't reach kru. Check the connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-md flex-col gap-6" noValidate>
      <Field id="night-name" label="Name of the night" hint={`${name.trim().length}/${NIGHT_NAME_MAX}`}>
        <Input id="night-name" value={name} maxLength={NIGHT_NAME_MAX} autoComplete="off" onChange={(e) => setName(e.target.value)} className={FIELD} />
      </Field>
      <Field id="night-venue" label="Venue" hint={`${venue.trim().length}/${VENUE_MAX}`}>
        <Input id="night-venue" value={venue} maxLength={VENUE_MAX} autoComplete="off" onChange={(e) => setVenue(e.target.value)} className={FIELD} />
      </Field>
      <Field id="night-city" label="City">
        <select id="night-city" value={city} onChange={(e) => setCity(e.target.value)} className={`${FIELD} w-full border`}>
          {CITIES.map((c) => (
            <option key={c.name} value={c.name}>
              {c.name}
            </option>
          ))}
        </select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field id="night-date" label="Date">
          <Input id="night-date" type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} className={FIELD} />
        </Field>
        <Field id="night-time" label="Doors (Bucharest)">
          <Input id="night-time" type="time" value={time} onChange={(e) => setTime(e.target.value)} className={FIELD} />
        </Field>
      </div>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-label text-snow/70 uppercase">Kind of night</legend>
        <div className="flex flex-wrap gap-2">
          {NIGHT_KINDS.map((k) => (
            <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={chip(kind === k)}>
              {k}
            </button>
          ))}
        </div>
      </fieldset>
      <Field id="night-blurb" label="One line for fans (optional)" hint={`${blurb.trim().length}/${BLURB_MAX}`}>
        <Input id="night-blurb" value={blurb} maxLength={BLURB_MAX} autoComplete="off" onChange={(e) => setBlurb(e.target.value)} className={FIELD} />
      </Field>
      {problem && (
        <p key={problem} role="alert" className={`${ERROR} animate-shake`}>
          {problem}
        </p>
      )}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "One moment…" : "Put it on kru"}
      </button>
      <p className="text-body-sm text-snow/70">It shows up in Discover with a “New” sticker, with you as the headliner.</p>
    </form>
  );
}
