import { Discover, type FeedEvent } from "@/components/fan/discover";
import { createClient } from "@/lib/supabase/server";

const dateFormat = new Intl.DateTimeFormat("en-GB", {
  weekday: "short",
  day: "numeric",
  month: "short",
  timeZone: "Europe/Bucharest",
});

export default async function Page() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select("id, name, city, starts_at, kind, featured, squads(id, name, max_members, vibe_tags, squad_members(count))")
    .order("starts_at");

  if (error) {
    return <p role="alert" className="text-body font-semibold text-pink">Couldn&apos;t load events. Pull to refresh.</p>;
  }

  const events: FeedEvent[] = data.map((e) => ({
    id: e.id,
    name: e.name,
    city: e.city,
    kind: e.kind,
    featured: e.featured,
    date: dateFormat.format(new Date(e.starts_at)),
    squads: e.squads.map((s) => ({
      id: s.id,
      name: s.name,
      maxMembers: s.max_members,
      members: s.squad_members[0]?.count ?? 0,
      tags: s.vibe_tags,
    })),
  }));

  return <Discover events={events} />;
}
