"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { Users } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { hotButton, outlineButton, primaryButton } from "@/components/fan/fan-button";
import { formatEventDate } from "@/components/fan/event-date";
import { MyMemories } from "@/components/fan/my-memories";
import { EditProfile } from "@/components/fan/edit-profile";
import { POINTS_PER_CLIP } from "@/components/fan/duel";
import { initials } from "@/components/fan/initials";
import { deleteMyData, myPhoto } from "@/hooks/use-account";
import { creditOf, type EditCredit } from "@/hooks/use-drop";
import { leaveSquad, useFanProfile } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

type Clip = { id: string; createdAt: string; event: string; credit: EditCredit };

// statusul montajului pe fiecare clip (contracte.md, Ghid §1, 14:35)
const CREDIT_LABELS: Record<EditCredit, string> = {
  cutting: "Cutting…",
  used: "In the final edit",
  unused: "Edit ready",
  failed: "Edit failed",
};

export function MyProfile() {
  const profile = useFanProfile();
  const [clips, setClips] = useState<Clip[] | null>(null);
  const [squadPoints, setSquadPoints] = useState<number | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [leave, setLeave] = useState<"idle" | "confirm" | "leaving" | "error">("idle");
  const [erase, setErase] = useState<"idle" | "confirm" | "deleting" | "error">("idle");
  const router = useRouter();
  // poza ta din GET /api/me: link de 10 minute, deci se recitește la revenire și când nu se mai încarcă
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const photoReload = useRef(0);
  const profileId = profile?.profileId;
  const squadId = profile?.squadId;

  const loadPhoto = useCallback(() => {
    fetch("/api/me", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ photo_url: string | null }>) : null))
      .then((body) => body && setPhotoUrl(body.photo_url))
      // fără răspuns rămân inițialele
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadPhoto();
    const onVisible = () => document.visibilityState === "visible" && loadPhoto();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [loadPhoto]);

  // link expirat: o recitire cel mult la 30 s, ca o poză stricată să nu ceară /api/me în buclă
  const onPhotoBroken = () => {
    if (Date.now() - photoReload.current < 30_000) return;
    photoReload.current = Date.now();
    loadPhoto();
  };

  useEffect(() => {
    // fanul solo are doar clipurile lui: squad_points nu-l privește
    if (!profileId) return;
    let active = true;
    const supabase = createClient();
    Promise.all([
      supabase
        .from("drop_clips")
        .select("id, created_at, used_in_edit, drops(events(name), drop_edits(status))")
        .eq("profile_id", profileId)
        .order("created_at", { ascending: false })
        .throwOnError(),
      squadId ? supabase.from("squad_points").select("points").eq("squad_id", squadId).maybeSingle().throwOnError() : null,
    ])
      .then(([mine, squad]) => {
        if (!active) return;
        setClips(
          mine.data.map((c) => ({
            id: c.id,
            createdAt: c.created_at,
            event: c.drops.events.name,
            credit: creditOf(c.drops.drop_edits?.status, c.used_in_edit),
          })),
        );
        setSquadPoints(squad?.data?.points ?? 0);
        setError(false);
      })
      // și o eroare din mapare (ex. un drop fără eveniment) ajunge aici, nu lasă skeleton-ul pe ecran
      .catch(() => active && setError(true));
    return () => {
      active = false;
    };
  }, [profileId, squadId, attempt]);

  async function onLeave() {
    if (!profile) return;
    setLeave("leaving");
    try {
      await leaveSquad(profile);
      router.push("/discover");
    } catch {
      setLeave("error");
    }
  }

  async function onDelete() {
    setErase("deleting");
    if (await deleteMyData()) router.push("/discover");
    else setErase("error");
  }

  if (profile === undefined) {
    return (
      <div className="flex items-center gap-3" aria-hidden>
        <div className="size-16 rounded-full bg-snow/12" />
        <div className="h-7.5 w-32 rounded-sticker bg-snow/12" />
      </div>
    );
  }

  if (profile === null) {
    return (
      <section className="flex flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">No profile yet</p>
        <p className="font-display text-title-sm">Join a squad to start collecting points.</p>
        <Link href="/discover" className={primaryButton}>
          Find a squad
        </Link>
        <Link href="/account?signin=1" className={outlineButton}>
          I have an account
        </Link>
      </section>
    );
  }

  const photo = myPhoto.url ?? photoUrl;
  const leaveLabel = profile.squadId ? "Leave squad" : "Leave solo";
  const deleteLabel = profile.hasAccount ? "Delete my account and data" : "Delete my data";

  return (
    <>
      <header className="flex items-center gap-3">
        <Avatar className="size-16">
          {photo && <AvatarImage src={photo} alt="" onLoadingStatusChange={(status) => status === "error" && onPhotoBroken()} />}
          <AvatarFallback className="bg-lime font-bold text-ink">
            <span className="text-title-sm">{initials(profile.nickname)}</span>
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-col">
          <span className="truncate font-display text-title">{profile.nickname}</span>
          {profile.squadId ? (
            <Link href={`/squads/${profile.squadId}`} className="inline-flex min-h-11 items-center truncate text-body-sm text-snow/70 underline">
              {profile.squadName}
            </Link>
          ) : (
            <span className="inline-flex min-h-11 items-center text-body-sm text-snow/70">Filming solo</span>
          )}
        </div>
      </header>

      <Link href="/friends" className={outlineButton}>
        <Users size={20} aria-hidden /> Friends
      </Link>
      <EditProfile />

      <MyMemories />

      {error ? (
        <>
          <p role="alert" className="text-body font-semibold text-pink">
            Couldn&apos;t load your clips.
          </p>
          <button className={primaryButton} onClick={() => (setError(false), setClips(null), setAttempt((n) => n + 1))}>
            Try again
          </button>
        </>
      ) : clips === null ? (
        <div className="h-32 rounded-card bg-snow/12" />
      ) : (
        <>
          <section className="flex gap-3" aria-label="Your stats">
            <div className="flex flex-1 flex-col gap-1 rounded-card bg-pink p-5 text-black">
              <span className="text-label uppercase">Your points</span>
              <span className="font-display text-display-lg tabular-nums">{clips.length * POINTS_PER_CLIP}</span>
            </div>
            {profile.squadId && (
              <div className="flex flex-1 flex-col gap-1 rounded-card border border-pink p-5">
                <span className="text-label text-snow/70 uppercase">Squad points</span>
                <span className="font-display text-display-lg tabular-nums">{squadPoints}</span>
              </div>
            )}
          </section>

          <section aria-labelledby="my-clips" className="flex flex-col gap-2">
            <h2 id="my-clips" className="text-label text-snow/70 uppercase">
              Your DROP clips
            </h2>
            {clips.length === 0 ? (
              <>
                <p className="text-body text-snow/70">No clips yet. Keep the DROP screen open for the next one.</p>
                <Link href="/drop" className={primaryButton}>
                  Go to the DROP screen
                </Link>
              </>
            ) : (
              <ul className="flex flex-col gap-2">
                {clips.map((c) => (
                  <li key={c.id} className="flex min-h-14 items-center justify-between gap-3 rounded-tile border border-pink px-4 py-2">
                    <div className="flex min-w-0 flex-col">
                      <span className="truncate font-bold">{c.event}</span>
                      <span className={c.credit === "used" ? "text-body-sm font-bold text-lime" : "text-body-sm text-snow/70"}>
                        {CREDIT_LABELS[c.credit]}
                      </span>
                    </div>
                    <span className="shrink-0 text-body-sm text-snow/70">
                      {formatEventDate(c.createdAt)} · +{POINTS_PER_CLIP}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}

      {!profile.hasAccount && (
        <section aria-labelledby="keep-memories" className="flex flex-col gap-3 rounded-card border border-pink p-5">
          <h2 id="keep-memories" className="font-display text-title-sm">
            Keep your memories
          </h2>
          <p className="text-body text-snow/70">Create an account to keep your DROP clips on any phone.</p>
          <Link href="/account" className={primaryButton}>
            Create an account
          </Link>
        </section>
      )}

      <section aria-label={profile.squadId ? "Squad" : "Solo"} className="mt-4 flex flex-col gap-2">
        {leave === "idle" ? (
          <button className={outlineButton} onClick={() => setLeave("confirm")}>
            {leaveLabel}
          </button>
        ) : (
          <>
            <p className="text-body">
              {profile.squadId
                ? `Leave ${profile.squadName}? Your clips keep counting for them, and you can join another squad.`
                : "Stop filming solo? You can join a squad or come back any time."}
            </p>
            {leave === "error" && (
              <p role="alert" className="text-body font-semibold text-pink">
                Couldn&apos;t leave. Check your connection and try again.
              </p>
            )}
            <button className={hotButton} onClick={onLeave} disabled={leave === "leaving"}>
              {leave === "leaving" ? "Leaving…" : leaveLabel}
            </button>
            {/* autoFocus: butonul apăsat dispare, iar focusul nu rămâne pe nimic */}
            <button className={outlineButton} onClick={() => setLeave("idle")} disabled={leave === "leaving"} autoFocus>
              Stay
            </button>
          </>
        )}
      </section>

      {/* contracte.md, Ghid §6: merge și pentru fanii anonimi; montajele publice rămân */}
      <section aria-label="Your data" className="flex flex-col gap-2">
        {/* ruta lui Backend; <a> simplu, nu Link: e un fișier de descărcat, nu o pagină */}
        <a href="/api/me/export" download className={outlineButton}>
          Download my data
        </a>
        {erase === "idle" ? (
          <button className={outlineButton} onClick={() => setErase("confirm")}>
            {deleteLabel}
          </button>
        ) : (
          <>
            <p className="text-body">
              Delete your profile, clips{profile.hasAccount ? ", photo and account" : ""}? Public DROP videos stay up. This
              can&apos;t be undone.
            </p>
            {erase === "error" && (
              <p role="alert" className="text-body font-semibold text-pink">
                Couldn&apos;t delete. Check your connection and try again.
              </p>
            )}
            <button className={hotButton} onClick={onDelete} disabled={erase === "deleting"}>
              {erase === "deleting" ? "Deleting…" : deleteLabel}
            </button>
            <button className={outlineButton} onClick={() => setErase("idle")} disabled={erase === "deleting"} autoFocus>
              Keep my data
            </button>
          </>
        )}
      </section>
    </>
  );
}
