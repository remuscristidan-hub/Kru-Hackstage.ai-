"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { User } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";

// squadName și artistName le ținem local ca ecranul /drop să nu mai citească din DB.
// squadId null = fan solo la eveniment (event_fans), fără squad
export type JoinTarget = { squadId: string | null; eventId: string; squadName: string | null; artistName: string | null };
// hasAccount: sesiunea nu mai e anonimă (contul de după DROP, contracte.md pasul 9)
export type FanProfile = JoinTarget & { profileId: string; nickname: string; hasAccount?: boolean };

const PROFILE_KEY = "kru.profile";
// pe telefonul ăsta s-a intrat cu un cont: și fanul fără squad (intrat direct) are nevoie de el
export const ACCOUNT_KEY = "kru.hasAccount";
// squad-ul sau evenimentul ales înainte de cont: fanul intră în el abia după sign-in (aplicația merge doar cu cont)
const PENDING_KEY = "kru.pendingJoin";

// după cont, un join anonim ar face alt profil: fanul intră cu email și parola (contracte.md, Ghid §6)
export class SignInNeeded extends Error {}
// squad-ul are deja max_members: fanul alege altul
export class SquadFull extends Error {}

// un profil stricat în localStorage sau salvat înainte de eventId (nu știe pe ce canal să asculte): fanul intră din nou
function parseProfile(raw: string): FanProfile | null {
  try {
    const profile = JSON.parse(raw) as FanProfile;
    return profile.eventId ? profile : null;
  } catch {
    return null;
  }
}

// unde se reintră după o sesiune pierdută: squad-ul sau, solo, evenimentul
export const joinHref = (target: JoinTarget) => (target.squadId ? `/join/${target.squadId}` : `/join/event/${target.eventId}`) as `/join/${string}`;

// fanul iese din squad sau, dacă era solo, din event_fans. Punctele câștigate rămân în clasament
async function leaveCurrent(supabase: ReturnType<typeof createClient>, from: JoinTarget, profileId: string) {
  return from.squadId
    ? supabase.from("squad_members").delete().eq("squad_id", from.squadId).eq("profile_id", profileId)
    : supabase.from("event_fans").delete().eq("event_id", from.eventId).eq("profile_id", profileId);
}

// cont = sesiune care nu mai e anonimă (contracte.md, Ghid §6, „Are cont?”)
export const hasAccount = (user: User | null | undefined) => user?.is_anonymous === false;

// Pasul 1: sesiunea (anonimă doar cât fanul își face contul) și rândul din profiles (id = auth.uid()).
// handle = @username-ul deja verificat cu GET /api/handles; display_name e tot el (contracte.md, Ghid §13)
export async function startProfile(handle: string): Promise<User> {
  const supabase = createClient();
  const { data: session } = await supabase.auth.getSession();
  let user = session.session?.user;
  if (!user) {
    // după cont, o sesiune anonimă nouă ar face alt profil: fanul intră cu email și parola
    if (hadAccount()) throw new SignInNeeded();
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) throw error ?? new Error("anonymous sign-in failed");
    user = data.user;
  }
  await supabase
    .from("profiles")
    .upsert({ id: user.id, handle, display_name: handle })
    .throwOnError();
  return user;
}

// Pasul 4, doar cu cont: squad_members sau, solo, event_fans
export async function addToEvent(target: JoinTarget): Promise<FanProfile> {
  const previous = readProfile();
  const supabase = createClient();
  const { data: session } = await supabase.auth.getSession();
  const user = session.session?.user;
  if (!hasAccount(user)) throw new SignInNeeded();
  const profileId = user!.id;
  // @username-ul din cont (poate fi schimbat pe Me sau pe alt telefon)
  const { handle } = (await supabase.from("profiles").select("handle").eq("id", profileId).single().throwOnError()).data;
  if (target.squadId) {
    const { error } = await supabase
      .from("squad_members")
      .upsert({ squad_id: target.squadId, profile_id: profileId }, { ignoreDuplicates: true });
    // 23514 = squad-ul e plin: trigger-ul din bază, mesajul squad_full (singurul check la intrarea în squad)
    if (error?.code === "23514") throw new SquadFull();
    if (error) throw error;
  } else {
    await supabase
      .from("event_fans")
      .upsert({ event_id: target.eventId, profile_id: profileId }, { ignoreDuplicates: true })
      .throwOnError();
  }
  // un fan e ori solo, ori într-un singur squad: locul vechi nu-l mai numără. Dacă ștergerea pică, intrarea tot a reușit
  if (previous && previous.profileId === profileId && (previous.squadId !== target.squadId || previous.eventId !== target.eventId)) {
    const { error } = await leaveCurrent(supabase, previous, profileId);
    if (error) console.warn("leaving the previous squad failed", error);
  }

  localStorage.setItem(ACCOUNT_KEY, "1");
  const profile: FanProfile = { ...target, profileId, nickname: handle, hasAccount: true };
  saveProfile(profile);
  clearPendingJoin();
  return profile;
}

// sessionStorage: ține cât e deschis tab-ul, adică cât durează fluxul de cont
export function savePendingJoin(pending: JoinTarget) {
  sessionStorage.setItem(PENDING_KEY, JSON.stringify(pending));
}

export function readPendingJoin(): JoinTarget | null {
  try {
    const pending = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null") as JoinTarget | null;
    return pending?.eventId ? pending : null;
  } catch {
    return null;
  }
}

export function clearPendingJoin() {
  sessionStorage.removeItem(PENDING_KEY);
}

export const hadAccount = () => !!readProfile()?.hasAccount || localStorage.getItem(ACCOUNT_KEY) === "1";

export function readProfile(): FanProfile | null {
  return parseProfile(localStorage.getItem(PROFILE_KEY) ?? "");
}

// ecranele deschise (Me, /drop) văd pe loc profilul nou, de exemplu username-ul schimbat pe Me
const PROFILE_CHANGED = "kru:profile";
function subscribeProfile(onChange: () => void) {
  window.addEventListener(PROFILE_CHANGED, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(PROFILE_CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function saveProfile(profile: FanProfile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  window.dispatchEvent(new Event(PROFILE_CHANGED));
}

// id-ul din sesiune: îl are și fanul cu cont care n-a intrat încă în niciun squad (fără kru.profile)
export function useMyId(): string | null {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    createClient()
      .auth.getSession()
      .then(({ data }) => active && setId(data.session?.user.id ?? null));
    return () => {
      active = false;
    };
  }, []);
  return id;
}

// undefined = încă nu știm (randare pe server), null = fanul n-a intrat în niciun squad
export function useFanProfile(): FanProfile | null | undefined {
  const raw = useSyncExternalStore(
    subscribeProfile,
    () => localStorage.getItem(PROFILE_KEY),
    () => undefined,
  );
  return useMemo(() => (typeof raw === "string" ? parseProfile(raw) : raw), [raw]);
}

// squad-ul ales înainte de cont, citit după hidratare (sessionStorage nu există pe server)
export function usePendingJoin(): JoinTarget | null | undefined {
  const raw = useSyncExternalStore(
    () => () => {},
    () => sessionStorage.getItem(PENDING_KEY),
    () => undefined,
  );
  return useMemo(() => (raw === undefined ? undefined : readPendingJoin()), [raw]);
}

// Me → Leave. RLS („leave self”) lasă fanul să-și șteargă doar rândul lui; clipurile rămân la squad
export async function leaveSquad(profile: FanProfile) {
  const { error } = await leaveCurrent(createClient(), profile, profile.profileId);
  if (error) throw error;
  clearProfile();
}

// ecranele deja deschise în tab citesc profilul prin evenimentul ăsta: fără el ar rămâne cu fanul vechi
export function clearProfile() {
  localStorage.removeItem(PROFILE_KEY);
  window.dispatchEvent(new Event(PROFILE_CHANGED));
}

export function useJoinSquad(target: JoinTarget) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);

  // "account": fanul își face întâi contul (numele și @username-ul sunt primul pas); intră în squad după sign-in
  async function join(): Promise<FanProfile | "account" | null> {
    setPending(true);
    setError(null);
    try {
      const { data } = await createClient().auth.getSession();
      if (hasAccount(data.session?.user)) return await addToEvent(target);
      // după cont, o sesiune anonimă nouă ar face alt profil: fanul intră cu email și parola
      if (hadAccount()) throw new SignInNeeded();
      savePendingJoin(target);
      return "account";
    } catch (err) {
      if (err instanceof SignInNeeded) {
        setNeedsSignIn(true);
        setError("You have an account. Sign in to join.");
        return null;
      }
      if (err instanceof SquadFull) {
        setError("Squad full. Pick another squad.");
        return null;
      }
      console.error("join failed", err);
      setError(target.squadId ? "Couldn't join the squad. Try again." : "Couldn't join the event. Try again.");
      return null;
    } finally {
      setPending(false);
    }
  }

  return { join, pending, error, needsSignIn };
}
