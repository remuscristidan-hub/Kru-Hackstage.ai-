"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, Download, LogOut, Trash2, Users } from "lucide-react";
import { hotButton, outlineButton, primaryButton } from "@/components/fan/fan-button";
import { MyArtists } from "@/components/fan/my-artists";
import { MyMemories } from "@/components/fan/my-memories";
import { EditProfile } from "@/components/fan/edit-profile";
import { MyClips, MyStats, type Clip } from "@/components/fan/me-clips";
import { ProfileHeader, ProfileHeaderSkeleton } from "@/components/fan/me-header";
import { listRow } from "@/components/fan/me-row";
import { RewardsRow, useRewards } from "@/components/fan/rewards";
import { deleteMyData, myPhoto } from "@/hooks/use-account";
import { creditOf } from "@/hooks/use-drop";
import { leaveSquad, useFanProfile } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

export function MyProfile() {
  const profile = useFanProfile();
  const [clips, setClips] = useState<Clip[] | null>(null);
  const [squadPoints, setSquadPoints] = useState<number | null>(null);
  // fan_points: punctele tale de la toate concertele; null = view-ul n-a răspuns, MyStats numără doar clipurile
  const [myPoints, setMyPoints] = useState<number | null>(null);
  // portofelul de recompense (contracte.md §16): soldul de pe Me și rândul Rewards; fără cont nu răspunde
  const { data: rewards } = useRewards();
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [leave, setLeave] = useState<"idle" | "confirm" | "leaving" | "error">("idle");
  const [erase, setErase] = useState<"idle" | "confirm" | "deleting" | "error">("idle");
  const router = useRouter();
  // poza ta din GET /api/me: link de 10 minute, deci se recitește la revenire și când nu se mai încarcă
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  // numele real vine din același răspuns; până atunci header-ul arată doar @username-ul
  const [fullName, setFullName] = useState<string | null>(null);
  const photoReload = useRef(0);
  const profileId = profile?.profileId;
  const squadId = profile?.squadId;

  const loadPhoto = useCallback(() => {
    fetch("/api/me", { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<{ photo_url: string | null; full_name?: string | null }>) : null))
      .then((body) => body && (setPhotoUrl(body.photo_url), setFullName(body.full_name ?? null)))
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
      // fără throwOnError: punctele personale sunt un plus, o eroare aici nu ascunde clipurile
      supabase.from("fan_points").select("points").eq("profile_id", profileId).maybeSingle(),
    ])
      .then(([mine, squad, personal]) => {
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
        setMyPoints(personal.data?.points ?? null);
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

  if (profile === undefined) return <ProfileHeaderSkeleton />;

  if (profile === null) {
    return (
      <>
        {/* contul demo de la jurizare n-are profil până la primul join, dar are deja puncte de cheltuit */}
        <RewardsRow data={rewards} />
        <section className="flex animate-rise flex-col gap-3 rounded-card border border-pink p-5">
        <p className="text-label text-snow/70 uppercase">No profile yet</p>
        <p className="font-display text-title-sm">Join a squad to start collecting points.</p>
        <Link href="/discover" className={primaryButton}>
          Find a squad
        </Link>
        <Link href="/account?signin=1" className={outlineButton}>
          I have an account
        </Link>
        </section>
      </>
    );
  }

  const photo = myPhoto.url ?? photoUrl;
  const leaveLabel = profile.squadId ? "Leave squad" : "Leave solo";
  const deleteLabel = profile.hasAccount ? "Delete my account and data" : "Delete my data";

  return (
    <>
      <ProfileHeader
        nickname={profile.nickname}
        fullName={fullName}
        squad={profile.squadId ? { id: profile.squadId, name: profile.squadName } : null}
        photo={photo}
        onPhotoBroken={onPhotoBroken}
      />

      {/* clipurile se citesc o dată pentru scor și pentru listă; eroarea și skeleton-ul stau în locul scorului */}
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
        <div aria-hidden className="h-44 rounded-card bg-snow/12" />
      ) : (
        <MyStats clips={clips.length} points={rewards ? rewards.wallet.balance : myPoints} squadPoints={profile.squadId ? squadPoints : null} />
      )}

      <div className="flex flex-col gap-2">
        <RewardsRow data={rewards} />
        <Link href="/friends" className={listRow}>
          <Users size={20} aria-hidden className="shrink-0 text-lime" />
          <span className="flex-1">Friends</span>
          <ChevronRight size={20} aria-hidden className="shrink-0 text-snow/70" />
        </Link>
        <EditProfile onSaved={(saved) => setFullName(saved.fullName || null)} />
      </div>

      {profileId && <MyArtists profileId={profileId} />}

      <MyMemories />

      {!error && clips !== null && <MyClips clips={clips} />}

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

      {/* zona de ieșire și de ștergere: liniștită, fără mișcare jucăușă; confirmarea apare doar cu un fade */}
      <div className="mt-4 flex flex-col gap-6 border-t border-snow/12 pt-6">
        <section aria-label={profile.squadId ? "Squad" : "Solo"} className="flex flex-col gap-2">
          {leave === "idle" ? (
            <button className={outlineButton} onClick={() => setLeave("confirm")}>
              <LogOut size={20} aria-hidden />
              {leaveLabel}
            </button>
          ) : (
            <div className="flex animate-fade-in flex-col gap-2">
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
            </div>
          )}
        </section>

        {/* contracte.md, Ghid §6: merge și pentru fanii anonimi; montajele publice rămân */}
        <section aria-label="Your data" className="flex flex-col gap-2">
          {/* ruta lui Backend; <a> simplu, nu Link: e un fișier de descărcat, nu o pagină */}
          <a href="/api/me/export" download className={outlineButton}>
            <Download size={20} aria-hidden />
            Download my data
          </a>
          {erase === "idle" ? (
            <button className={outlineButton} onClick={() => setErase("confirm")}>
              <Trash2 size={20} aria-hidden />
              {deleteLabel}
            </button>
          ) : (
            // ștergerea nu se poate anula: chenarul pink o separă de restul ecranului
            <div className="flex animate-fade-in flex-col gap-3 rounded-card border border-pink p-5">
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
            </div>
          )}
        </section>
      </div>
    </>
  );
}
