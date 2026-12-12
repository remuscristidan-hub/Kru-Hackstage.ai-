"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type SquadPoints = { squadId: string; name: string; points: number };

async function fetchSquadPoints(eventId: string): Promise<SquadPoints[]> {
  const supabase = createClient();
  const [points, squads] = await Promise.all([
    supabase.from("squad_points").select("squad_id, points").eq("event_id", eventId).throwOnError(),
    supabase.from("squads").select("id, name").eq("event_id", eventId).throwOnError(),
  ]);
  const byId = new Map(points.data.map((p) => [p.squad_id, p.points ?? 0]));
  return squads.data.map((s) => ({ squadId: s.id, name: s.name, points: byId.get(s.id) ?? 0 }));
}

// squad_points e un view, deci nu poate intra în publicația realtime: citim din nou la câteva secunde
const POLL_MS = 5000;

// refreshKey: dashboard-ul îl schimbă la fiecare clip nou, ca leaderboard-ul de pe proiector să nu aștepte poll-ul
export function useSquadPoints(eventId: string, refreshKey = 0) {
  const [rows, setRows] = useState<SquadPoints[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    const load = () =>
      fetchSquadPoints(eventId).then(
        (data) => {
          if (!active) return;
          setRows(data.sort((a, b) => b.points - a.points));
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
  }, [eventId, refreshKey]);

  return { rows, error };
}
