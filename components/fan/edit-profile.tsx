"use client";

import { useState } from "react";
import { Check } from "lucide-react";
import { Input } from "@/components/ui/input";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";
import { HANDLE_MESSAGES, normalizeHandle, useHandleCheck, type HandleReason } from "@/hooks/use-handle-check";
import { readProfile, saveProfile } from "@/hooks/use-join-squad";

// Me → numele real și @username-ul (contracte.md, Ghid §13). Numele real nu se citește din Supabase: vine din GET /api/me
const FIELD = "h-12 rounded-input border-snow bg-snow px-4 text-base text-ink";
const ERROR = "text-body font-semibold text-pink";

type Saved = { handle: string; fullName: string };

export function EditProfile() {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [open, setOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [username, setUsername] = useState("");
  const [error, setError] = useState<{ field: "name" | "username" | "form"; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const handle = normalizeHandle(username);
  // propriul username e „liber” pentru tine: nu-l verificăm cât nu se schimbă
  const { check } = useHandleCheck(saved && handle !== saved.handle ? username : "");

  async function start() {
    setBusy(true);
    setError(null);
    setDone(false);
    const res = await fetch("/api/me", { cache: "no-store" }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setError({ field: "form", message: "Couldn't load your profile. Try again." });
    const me = await res.json();
    const current = { handle: me.handle, fullName: me.full_name ?? "" };
    setSaved(current);
    setFullName(current.fullName);
    setUsername(current.handle);
    setOpen(true);
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!saved) return;
    const name = fullName.trim().replace(/\s+/g, " ");
    const nameChanged = name !== saved.fullName;
    if (nameChanged && (name.length < 1 || name.length > 40)) return setError({ field: "name", message: "Write your name, up to 40 characters." });
    const changes: { full_name?: string; handle?: string } = {};
    if (nameChanged) changes.full_name = name;
    if (handle !== saved.handle) changes.handle = handle;
    if (!changes.full_name && !changes.handle) return setOpen(false);
    setBusy(true);
    setError(null);
    const res = await fetch("/api/me", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(changes),
    }).catch(() => null);
    setBusy(false);
    if (!res) return setError({ field: "form", message: "Couldn't save. Check your connection and try again." });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const reason = body.reason as string | undefined;
      if (reason === "full_name_invalid") return setError({ field: "name", message: "Write your name, up to 40 characters." });
      if (reason && reason in HANDLE_MESSAGES) return setError({ field: "username", message: HANDLE_MESSAGES[reason as HandleReason] });
      return setError({ field: "form", message: "Couldn't save. Try again." });
    }
    // numele de pe ecrane (Me, /drop, squad-ul) vine din kru.profile
    const profile = readProfile();
    if (profile) saveProfile({ ...profile, nickname: body.handle });
    setSaved({ handle: body.handle, fullName: body.full_name ?? "" });
    setOpen(false);
    setDone(true);
  }

  if (!open) {
    return (
      <>
        <button className={outlineButton} onClick={start} disabled={busy}>
          {busy ? "Loading…" : "Edit name and username"}
        </button>
        <p aria-live="polite" className={error ? ERROR : "text-body text-snow/70"}>
          {error?.message ?? (done ? "Saved." : "")}
        </p>
      </>
    );
  }

  const usernameMessage = error?.field === "username" ? error.message : check && !check.available ? HANDLE_MESSAGES[check.reason ?? "handle_invalid"] : null;

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-3 rounded-card bg-ink p-5" noValidate>
      <label htmlFor="edit-name" className="text-label uppercase">
        Your name
      </label>
      <Input
        id="edit-name"
        className={FIELD}
        value={fullName}
        onChange={(e) => setFullName(e.target.value)}
        autoComplete="name"
        maxLength={40}
        aria-invalid={error?.field === "name" ? true : undefined}
        aria-describedby={error?.field === "name" ? "edit-name-error" : undefined}
      />
      {error?.field === "name" && (
        <p id="edit-name-error" role="alert" className={ERROR}>
          {error.message}
        </p>
      )}
      <label htmlFor="edit-username" className="text-label uppercase">
        @username
      </label>
      <Input
        id="edit-username"
        className={FIELD}
        value={username}
        onChange={(e) => (setUsername(e.target.value.toLowerCase().replace(/\s/g, "")), setError(null))}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={24}
        aria-invalid={usernameMessage ? true : undefined}
        aria-describedby="edit-username-status"
      />
      <div id="edit-username-status" aria-live="polite" className="flex flex-col gap-2">
        {usernameMessage ? (
          <p className={ERROR}>{usernameMessage}</p>
        ) : check?.available ? (
          <p className="flex items-center gap-2 text-body font-semibold text-lime">
            <Check size={18} aria-hidden /> @{check.handle} is free
          </p>
        ) : null}
        {check && !check.available && check.suggestions.length > 0 && (
          <div role="group" aria-label="Free usernames" className="flex flex-wrap gap-2">
            {check.suggestions.map((s) => (
              <button key={s} type="button" onClick={() => setUsername(s)} className="flex min-h-11 items-center rounded-full border border-pink px-4 text-chip">
                @{s}
              </button>
            ))}
          </div>
        )}
      </div>
      {error?.field === "form" && (
        <p role="alert" className={ERROR}>
          {error.message}
        </p>
      )}
      <button type="submit" className={primaryButton} disabled={busy}>
        {busy ? "Saving…" : "Save"}
      </button>
      <button type="button" className={outlineButton} onClick={() => (setOpen(false), setError(null))} disabled={busy}>
        Cancel
      </button>
    </form>
  );
}
