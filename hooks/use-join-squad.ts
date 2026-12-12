"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { createClient } from "@/lib/supabase/client";

// squadName și artistName le ținem local ca ecranul /drop să nu mai citească din DB
export type JoinTarget = { squadId: string; eventId: string; squadName: string; artistName: string | null };
export type FanProfile = JoinTarget & { profileId: string; nickname: string };

const PROFILE_KEY = "kru.profile";

export function validateNickname(raw: string): string | null {
  const nickname = raw.trim();
  if (nickname.length < 2) return "Pick a nickname with at least 2 letters.";
  if (nickname.length > 20) return "Keep it under 20 letters.";
  return null;
}

// Fluxul DROP, pasul 1: sesiune anonimă, rândul din profiles (id = auth.uid()), apoi cel din squad_members
async function joinSquad(target: JoinTarget, nickname: string): Promise<FanProfile> {
  const supabase = createClient();
  const { data: session } = await supabase.auth.getSession();
  let user = session.session?.user;
  if (!user) {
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

  const profile: FanProfile = { ...target, profileId: user.id, nickname };
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  return profile;
}

// undefined = încă nu știm (randare pe server), null = fanul n-a intrat în niciun squad
export function useFanProfile(): FanProfile | null | undefined {
  const raw = useSyncExternalStore(
    () => () => {},
    () => localStorage.getItem(PROFILE_KEY),
    () => undefined,
  );
  return useMemo(() => {
    if (typeof raw !== "string") return raw;
    let profile: FanProfile;
    try {
      profile = JSON.parse(raw) as FanProfile;
    } catch {
      // un profil stricat în localStorage nu dărâmă aplicația: fanul intră din nou
      return null;
    }
    // profilele salvate înainte de eventId nu știu pe ce canal să asculte: fanul intră din nou
    return profile.eventId ? profile : null;
  }, [raw]);
}

export function useJoinSquad(target: JoinTarget) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      console.error("join failed", err);
      setError("Couldn't join the squad. Try again.");
      return null;
    } finally {
      setPending(false);
    }
  }

  return { join, pending, error };
}
