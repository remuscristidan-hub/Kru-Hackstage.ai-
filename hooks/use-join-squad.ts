"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

// squadName și artistName le ținem local ca ecranul /drop să nu mai citească din DB
export type JoinTarget = { squadId: string; eventId: string; squadName: string; artistName: string | null };
// hasAccount: sesiunea nu mai e anonimă (contul de după DROP, contracte.md pasul 9)
export type FanProfile = JoinTarget & { profileId: string; nickname: string; hasAccount?: boolean };

const PROFILE_KEY = "kru.profile";

// după cont, un join anonim ar face alt profil: fanul intră cu email și parola (contracte.md, Ghid §6)
export class SignInNeeded extends Error {}

export function validateNickname(raw: string): string | null {
  const nickname = raw.trim();
  if (nickname.length < 2) return "Pick a nickname with at least 2 letters.";
  if (nickname.length > 20) return "Keep it under 20 letters.";
  return null;
}

// un profil stricat în localStorage sau salvat înainte de eventId (nu știe pe ce canal să asculte): fanul intră din nou
function parseProfile(raw: string): FanProfile | null {
  try {
    const profile = JSON.parse(raw) as FanProfile;
    return profile.eventId ? profile : null;
  } catch {
    return null;
  }
}

// Fluxul DROP, pasul 1: sesiune anonimă, rândul din profiles (id = auth.uid()), apoi cel din squad_members
async function joinSquad(target: JoinTarget, nickname: string): Promise<FanProfile> {
  const previous = parseProfile(localStorage.getItem(PROFILE_KEY) ?? "");
  const supabase = createClient();
  const { data: session } = await supabase.auth.getSession();
  let user = session.session?.user;
  if (!user) {
    if (previous?.hasAccount) throw new SignInNeeded();
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error || !data.user) throw error ?? new Error("anonymous sign-in failed");
    user = data.user;
  }
  await supabase
    .from("profiles")
    .upsert({ id: user.id, handle: nickname, display_name: nickname })
    .throwOnError();
  await supabase
    .from("squad_members")
    .upsert({ squad_id: target.squadId, profile_id: user.id }, { ignoreDuplicates: true })
    .throwOnError();
  // aplicația ține un singur squad: cel vechi nu-l mai numără printre membri. Dacă ștergerea pică, intrarea tot a reușit
  if (previous && previous.squadId !== target.squadId) {
    const { error } = await supabase.from("squad_members").delete().eq("squad_id", previous.squadId).eq("profile_id", user.id);
    if (error) console.warn("leaving the previous squad failed", error);
  }

  const profile: FanProfile = { ...target, profileId: user.id, nickname, hasAccount: user.is_anonymous === false };
  saveProfile(profile);
  return profile;
}

export function readProfile(): FanProfile | null {
  return parseProfile(localStorage.getItem(PROFILE_KEY) ?? "");
}

export function saveProfile(profile: FanProfile) {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

// undefined = încă nu știm (randare pe server), null = fanul n-a intrat în niciun squad
export function useFanProfile(): FanProfile | null | undefined {
  const raw = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(PROFILE_KEY),
    () => undefined,
  );
  return useMemo(() => (typeof raw === "string" ? parseProfile(raw) : raw), [raw]);
}

// Me → Leave squad. RLS („leave self”) lasă fanul să-și șteargă doar rândul lui; clipurile rămân la squad
export async function leaveSquad(profile: FanProfile) {
  await createClient()
    .from("squad_members")
    .delete()
    .eq("squad_id", profile.squadId)
    .eq("profile_id", profile.profileId)
    .throwOnError();
  localStorage.removeItem(PROFILE_KEY);
}

export function useJoinSquad(target: JoinTarget) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsSignIn, setNeedsSignIn] = useState(false);

  async function join(rawNickname: string): Promise<FanProfile | null> {
    const invalid = validateNickname(rawNickname);
    if (invalid) {
      setError(invalid);
      return null;
    }
    setPending(true);
    setError(null);
    try {
      return await joinSquad(target, rawNickname.trim());
    } catch (err) {
      if (err instanceof SignInNeeded) {
        setNeedsSignIn(true);
        setError("You have an account. Sign in to join.");
        return null;
      }
      console.error("join failed", err);
      setError("Couldn't join the squad. Try again.");
      return null;
    } finally {
      setPending(false);
    }
  }

  return { join, pending, error, needsSignIn };
}
