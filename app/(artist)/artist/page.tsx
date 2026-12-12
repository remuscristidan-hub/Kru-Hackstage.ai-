import { DropDashboard } from "@/components/artist/drop-dashboard";
import { DEMO_ARTIST_ID, DEMO_EVENT_ID } from "@/lib/db/demo";
import { createClient } from "@/lib/supabase/server";

// Ghid §2 și §4: numele artistului și al evenimentului vin doar din DB, după ID; în cod nu stă niciun nume
export default async function Page() {
  const supabase = await createClient();
  const [{ data: artist }, { data: event }] = await Promise.all([
    supabase.from("artists").select("name").eq("id", DEMO_ARTIST_ID).maybeSingle(),
    supabase.from("events").select("name, city").eq("id", DEMO_EVENT_ID).maybeSingle(),
  ]);

  return (
    <DropDashboard
      eventId={DEMO_EVENT_ID}
      artistName={artist?.name ?? "Artist"}
      eventLabel={event ? `${event.name} · ${event.city}` : null}
    />
  );
}
