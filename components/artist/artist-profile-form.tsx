"use client";

import type { Route } from "next";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { chip, ERROR, Field } from "@/components/artist/artist-join";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { ARTIST_BIO_MAX, ARTIST_GENRES } from "@/lib/db/artist-rules";

// „Edit” de pe pagina artistului (contracte.md, „Artiștii cu cont”): bio-ul (cel mult 160 de caractere) și genul,
// prin PATCH /api/artists/me. Numele și @handle-ul rămân cele de la cont
export function ArtistProfileForm({ handle, bio: startBio, genre: startGenre }: { handle: string; bio: string | null; genre: string | null }) {
  const [bio, setBio] = useState(startBio ?? "");
  const [genre, setGenre] = useState<string | null>(startGenre);
  const [pending, setPending] = useState(false);
  const [saved, setSaved] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    setSaved(false);
    setPending(true);
    try {
      const res = await fetch("/api/artists/me", {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ bio: bio.trim() || null, genre }),
      });
      if (!res.ok) {
        const body = (await res.json().catch(() => ({}))) as { reason?: string };
        setProblem(
          body.reason === "bio_invalid"
            ? `Keep it under ${ARTIST_BIO_MAX} characters, in Latin letters.`
            : body.reason === "mentions_artist"
              ? "Your bio can't use another artist's name."
              : "Couldn't save. Try again.",
        );
        return;
      }
      setSaved(true);
    } catch {
      setProblem("Couldn't reach kru. Check the connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-md flex-col gap-6" noValidate>
      <Field id="artist-bio" label="About you" hint={`${bio.trim().length}/${ARTIST_BIO_MAX}`}>
        <textarea
          id="artist-bio"
          value={bio}
          maxLength={ARTIST_BIO_MAX}
          rows={4}
          onChange={(e) => {
            setBio(e.target.value);
            setSaved(false);
          }}
          className="rounded-input border border-snow bg-snow px-4 py-3 text-base text-ink"
        />
      </Field>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-label text-snow/70 uppercase">Genre</legend>
        <div className="flex flex-wrap gap-2">
          {ARTIST_GENRES.map((g) => (
            <button
              key={g}
              type="button"
              aria-pressed={genre === g}
              onClick={() => {
                setGenre(genre === g ? null : g);
                setSaved(false);
              }}
              className={chip(genre === g)}
            >
              {g}
            </button>
          ))}
        </div>
      </fieldset>
      {problem && (
        <p key={problem} role="alert" className={`${ERROR} animate-shake`}>
          {problem}
        </p>
      )}
      {saved && (
        <p role="status" className="animate-fade-in text-body font-semibold text-lime">
          Saved.
        </p>
      )}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "Saving…" : "Save"}
      </button>
      <Link href={`/a/${handle}` as Route} className={outlineButton}>
        See your page
      </Link>
    </form>
  );
}
