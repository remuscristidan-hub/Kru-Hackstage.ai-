"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Input } from "@/components/ui/input";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { ARTIST_GENRES, ARTIST_NAME_MAX, ARTIST_NAME_PROBLEMS } from "@/lib/db/artist-rules";
import { createClient } from "@/lib/supabase/client";

// „I'm an artist” (contracte.md, „Artiștii cu cont”): contul de artist face un artist NOU, cu codul de invitație de la kru.
// Un artist care e deja pe kru (din seed) nu se poate revendica de aici. Același ecran are și intrarea în cont.
export const FIELD = "h-12 rounded-input border-snow bg-snow px-4 text-base text-ink";
export const ERROR = "text-body font-semibold text-pink";
export const chip = (on: boolean) =>
  `flex min-h-11 shrink-0 items-center rounded-full border px-4 text-chip transition-colors duration-250 ${on ? "border-transparent bg-lime text-ink" : "border-snow/20"}`;

// „Luna Vex” → „luna.vex”, ca pe server (lib/db/handles.ts, slugifyName)
const slug = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[\s-]+/g, ".")
    .replace(/[^a-z0-9._]/g, "")
    .replace(/\.{2,}/g, ".")
    .replace(/^[._]+|[._]+$/g, "")
    .slice(0, 24)
    .replace(/[._]+$/g, "");

const MESSAGES: Record<string, string> = {
  ...ARTIST_NAME_PROBLEMS,
  signup_closed: "Artist accounts aren't open right now.",
  invite_invalid: "That invite code isn't right.",
  invalid_email: "Enter a valid email address.",
  weak_password: "The password needs 8 to 72 characters.",
  email_taken: "This email already has a kru account. Sign in instead.",
  invalid_genre: "Pick a genre from the list.",
};

export function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-label text-snow/70 uppercase">
          {label}
        </label>
        {hint && <span className="text-body-sm text-snow/70 tabular-nums">{hint}</span>}
      </span>
      {children}
    </div>
  );
}

export function ArtistJoin() {
  const router = useRouter();
  const [mode, setMode] = useState<"create" | "signin">("create");
  const [name, setName] = useState("");
  const [handle, setHandle] = useState("");
  const [handleEdited, setHandleEdited] = useState(false);
  const [genre, setGenre] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [invite, setInvite] = useState("");
  const [pending, setPending] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const shownHandle = handleEdited ? handle : slug(name);

  // după sign-in: doar un cont de artist rămâne aici; un cont de fan iese din nou, ca să nu ajungă pe dashboard-ul demo
  async function enter(): Promise<boolean> {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
    if (error) {
      setProblem("Wrong email or password.");
      return false;
    }
    const { data: member } = await supabase.from("artist_members").select("artist_id").maybeSingle();
    if (!member) {
      await supabase.auth.signOut({ scope: "local" });
      setProblem("This is a fan account. Create an artist account with a new email.");
      return false;
    }
    router.replace("/artist");
    router.refresh();
    return true;
  }

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    setProblem(null);
    setPending(true);
    try {
      if (mode === "signin") {
        await enter();
        return;
      }
      const res = await fetch("/api/artists", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, name, handle: shownHandle, genre, invite_code: invite }),
      });
      if (res.status !== 201) {
        const body = (await res.json().catch(() => ({}))) as { reason?: string };
        setProblem(MESSAGES[body.reason ?? ""] ?? "Couldn't create the account. Try again.");
        return;
      }
      // contul există: dacă intrarea pică (rețeaua), artistul intră din „Sign in”
      if (!(await enter())) setMode("signin");
    } catch {
      setProblem("Couldn't reach kru. Check the connection and try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-md flex-col gap-6" noValidate>
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Artist account">
        <button type="button" aria-pressed={mode === "create"} onClick={() => setMode("create")} className={chip(mode === "create")}>
          New artist
        </button>
        <button type="button" aria-pressed={mode === "signin"} onClick={() => setMode("signin")} className={chip(mode === "signin")}>
          Sign in
        </button>
      </div>

      {mode === "create" && (
        <>
          <Field id="artist-name" label="Stage name" hint={`${name.trim().length}/${ARTIST_NAME_MAX}`}>
            <Input
              id="artist-name"
              value={name}
              maxLength={ARTIST_NAME_MAX}
              autoComplete="off"
              onChange={(e) => setName(e.target.value)}
              className={FIELD}
            />
          </Field>
          <Field id="artist-handle" label="Your page" hint="5–24 characters">
            <Input
              id="artist-handle"
              value={shownHandle}
              maxLength={24}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              onChange={(e) => {
                setHandleEdited(true);
                setHandle(e.target.value.toLowerCase());
              }}
              className={FIELD}
            />
          </Field>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-label text-snow/70 uppercase">Genre</legend>
            <div className="flex flex-wrap gap-2">
              {ARTIST_GENRES.map((g) => (
                <button key={g} type="button" aria-pressed={genre === g} onClick={() => setGenre(genre === g ? null : g)} className={chip(genre === g)}>
                  {g}
                </button>
              ))}
            </div>
          </fieldset>
        </>
      )}

      <Field id="artist-email" label="Email">
        <Input id="artist-email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className={FIELD} />
      </Field>
      <Field id="artist-password" label="Password" hint={mode === "create" ? "8+ characters, remember it" : undefined}>
        <Input
          id="artist-password"
          type="password"
          autoComplete={mode === "create" ? "new-password" : "current-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={FIELD}
        />
      </Field>
      {mode === "create" && (
        <Field id="artist-invite" label="Invite code">
          <Input id="artist-invite" autoComplete="off" value={invite} onChange={(e) => setInvite(e.target.value)} className={FIELD} />
        </Field>
      )}

      {problem && (
        <p key={problem} role="alert" className={`${ERROR} animate-shake`}>
          {problem}
        </p>
      )}
      <button type="submit" disabled={pending} className={primaryButton}>
        {pending ? "One moment…" : mode === "create" ? "Create artist account" : "Sign in"}
      </button>
      {mode === "create" && (
        <p className="text-body-sm text-snow/70">
          Only for new artists: names already on kru can&apos;t be claimed. No emails are sent; the email is just for signing in.
        </p>
      )}
      <a href="/artist" className={outlineButton}>
        Back to the dashboard
      </a>
    </form>
  );
}
