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

export function useSquadPoints(eventId: string) {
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
    const id = setInterval(load, POLL_MS);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, [eventId]);

  return { rows, error };
}
