"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";

export type Meetup = { zone: string | null; setBy: string | null };

// Punctul de întâlnire al squad-ului pe harta festivalului (contracte.md, Ghid §10): unul pe squad,
// îl pune sau îl mută orice membru, iar mutarea vine la toți prin realtime.
// undefined = se încarcă, null = squad-ul n-are încă punct
export function useSquadMeetup(squadId: string | null) {
  const [meetup, setMeetup] = useState<Meetup | null | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!squadId) return;
    const supabase = createClient();
    let active = true;
    // postgres changes nu se reiau: la SUBSCRIBED și la revenirea în aplicație citim o dată rândul
    const read = () =>
      supabase
        .from("squad_meetups")
        .select("zone, set_by")
        .eq("squad_id", squadId)
        .maybeSingle()
        .then(({ data, error }) => {
          if (!active) return;
          if (error) return setError("Couldn't load the meet point. It shows up when the connection is back.");
          setError(null);
          setMeetup(data && { zone: data.zone, setBy: data.set_by });
        });
    // nume unic: la o întoarcere rapidă pe hartă, realtime-js ar da canalul vechi, deja abonat, care nu mai primește nimic
    const channel = supabase
      .channel(`meetup:${squadId}:${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "squad_meetups", filter: `squad_id=eq.${squadId}` }, read)
      .subscribe((status) => {
        if (status === "SUBSCRIBED") read();
      });
    const onVisible = () => document.visibilityState === "visible" && read();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      active = false;
      document.removeEventListener("visibilitychange", onVisible);
      supabase.removeChannel(channel);
    };
  }, [squadId]);

  // zone null = șterge punctul. set_by trebuie să fie fanul din sesiune (RLS)
  async function setZone(zone: string | null, profileId: string) {
    if (!squadId) return;
    setError(null);
    const supabase = createClient();
    const { error } = zone
      ? await supabase
          .from("squad_meetups")
          .upsert({ squad_id: squadId, zone, label: null, meet_at: null, set_by: profileId }, { onConflict: "squad_id" })
      : await supabase.from("squad_meetups").delete().eq("squad_id", squadId);
    if (error) {
      console.error("meetup failed", error);
      return setError("Couldn't save the meet point. Check your connection and try again.");
    }
    setMeetup(zone ? { zone, setBy: profileId } : null);
  }

  return { meetup, error, setZone };
}
