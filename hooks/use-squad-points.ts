"use client";

import { useEffect, useState } from "react";
import { untyped } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

export type SquadPoints = { squadId: string; name: string; points: number };
export type SoloPoints = { profileId: string; handle: string; points: number };

async function fetchSquadPoints(eventId: string): Promise<SquadPoints[]> {
  const supabase = createClient();
  const [points, squads] = await Promise.all([
    supabase.from("squad_points").select("squad_id, points").eq("event_id", eventId).throwOnError(),
    supabase.from("squads").select("id, name").eq("event_id", eventId).throwOnError(),
  ]);
  const byId = new Map(points.data.map((p) => [p.squad_id, p.points ?? 0]));
  return squads.data.map((s) => ({ squadId: s.id, name: s.name, points: byId.get(s.id) ?? 0 })).sort((a, b) => b.points - a.points);
}

// fanii solo, cu 0 puncte cât n-au filmat (contract „DROP solo”, punctul 3)
async function fetchSoloPoints(eventId: string): Promise<SoloPoints[]> {
  const { data } = await untyped(createClient())
    .from("solo_points")
    .select("profile_id, handle, points")
    .eq("event_id", eventId)
    .order("points", { ascending: false })
    .throwOnError();
  return (data as { profile_id: string; handle: string; points: number | null }[]).map((r) => ({
    profileId: r.profile_id,
    handle: r.handle,
    points: r.points ?? 0,
  }));
}

// squad_points și solo_points sunt view-uri, deci nu pot intra în publicația realtime: citim din nou la câteva secunde
const POLL_MS = 5000;

function usePolledPoints<T>(fetcher: (eventId: string) => Promise<T[]>, eventId: string, refreshKey: number) {
  const [rows, setRows] = useState<T[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      fetcher(eventId).then(
        (data) => {
          if (!active) return;
          setRows(data);
          setError(false);
        },
        () => active && setError(true),
      );
    load();
    // cu telefonul în buzunar nu consumăm baterie și date la festival; la revenire citim imediat
    const id = setInterval(() => document.visibilityState === "visible" && load(), POLL_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [fetcher, eventId, refreshKey]);

  return { rows, error };
}

// refreshKey: dashboard-ul îl schimbă la fiecare clip nou, ca leaderboard-ul de pe proiector să nu aștepte poll-ul
export const useSquadPoints = (eventId: string, refreshKey = 0) => usePolledPoints(fetchSquadPoints, eventId, refreshKey);
export const useSoloPoints = (eventId: string, refreshKey = 0) => usePolledPoints(fetchSoloPoints, eventId, refreshKey);
