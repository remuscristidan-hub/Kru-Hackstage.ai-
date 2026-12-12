"use client";

import { useMemo, useState, useSyncExternalStore } from "react";

export type FanProfile = { profileId: string; nickname: string; squadId: string };

const PROFILE_KEY = "kru.profile";

export function validateNickname(raw: string): string | null {
  const nickname = raw.trim();
  if (nickname.length < 2) return "Pick a nickname with at least 2 letters.";
  if (nickname.length > 20) return "Keep it under 20 letters.";
  return null;
}

// mock: înlocuiește cu supabase.auth.signInAnonymously() + insert în profiles (id = auth.uid()) și squad_members (Backend, lib/supabase)
async function joinSquad(squadId: string, nickname: string): Promise<FanProfile> {
  const profile = { profileId: crypto.randomUUID(), nickname, squadId };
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
  return useMemo(() => (typeof raw === "string" ? (JSON.parse(raw) as FanProfile) : raw), [raw]);
}

export function useJoinSquad(squadId: string) {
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
      return await joinSquad(squadId, rawNickname.trim());
    } catch {
      setError("Couldn't join the squad. Try again.");
      return null;
    } finally {
      setPending(false);
    }
  }

  return { join, pending, error };
}
