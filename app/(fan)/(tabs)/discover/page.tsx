import type { FeedEvent } from "@/components/fan/event-card";
import { dayAndMonth, formatEventDate, isAhead } from "@/components/fan/event-date";
import { Explore } from "@/components/fan/explore";
import { RetryButton } from "@/components/fan/retry-button";
import { createClient } from "@/lib/supabase/server";

export default async function Page({ searchParams }: PageProps<"/discover">) {
  // în URL, ca „înapoi” de pe pagina evenimentului să revină pe hartă
  const map = (await searchParams).view === "map";
  const supabase = await createClient();
  const [{ data, error }, { data: edit }] = await Promise.all([
    supabase
      .from("events")
      .select("id, name, venue, city, starts_at, ends_at, kind, featured, lat, lng, cover_path, cover_credit, blurb, created_by, squads(name, max_members, squad_members(count)), event_artists(billing, artists(id, name, handle))")
      .order("featured", { ascending: false })
      .order("starts_at")
      .order("billing", { referencedTable: "event_artists" }),
    // țigla „Last DROP”: cel mai nou montaj gata; montajele sunt publice (bucket-ul drop-edits).
    // Doar de la serile kru (fără created_by): o seară pusă de un artist cu cont nu ajunge la toți fanii fără review
    supabase
      .from("drop_edits")
      .select("video_path, drops!inner(events!inner(name, created_by))")
      .is("drops.events.created_by", null)
      .eq("status", "ready")
      .not("video_path", "is", null)
      .order("ready_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  const events: FeedEvent[] = (data ?? []).map((e) => ({
    id: e.id,
    name: e.name,
    venue: e.venue,
    city: e.city,
    kind: e.kind,
    featured: e.featured,
    lat: e.lat,
    lng: e.lng,
    date: formatEventDate(e.starts_at),
    ...dayAndMonth(e.starts_at),
    startsAt: e.starts_at,
    // un festival care ține încă e tot „viitor”: contează sfârșitul serii
    upcoming: isAhead(e.ends_at),
    squads: e.squads.length,
    squadNames: e.squads.map((s) => s.name),
    spotsLeft: e.squads.reduce((sum, s) => sum + Math.max(0, s.max_members - (s.squad_members[0]?.count ?? 0)), 0),
    lineup: e.event_artists.map((ea) => ({ ...ea.artists, headliner: ea.billing === 1 })),
    cover: e.cover_path && e.cover_credit ? { path: e.cover_path, credit: e.cover_credit } : null,
    blurb: e.blurb,
    // seara pusă de un artist cu cont (POST /api/events): sticker-ul „New”
    isNew: e.created_by !== null,
  }));
  const lastDrop = edit?.video_path
    ? {
        eventName: edit.drops?.events?.name ?? "",
        url: supabase.storage.from("drop-edits").getPublicUrl(edit.video_path).data.publicUrl,
      }
    : null;

  return error ? (
    <>
      <h1 className="sr-only">Discover</h1>
      <p role="alert" className="text-body font-semibold text-pink">
        Couldn&apos;t load events. Check your connection.
      </p>
      <RetryButton />
    </>
  ) : (
    <Explore events={events} lastDrop={lastDrop} map={map} />
  );
}
