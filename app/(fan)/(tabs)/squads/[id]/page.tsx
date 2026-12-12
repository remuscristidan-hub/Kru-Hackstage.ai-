import { notFound } from "next/navigation";
import { Users } from "lucide-react";
import { CountUp } from "@/components/fan/count-up";
import { SquadMembers } from "@/components/fan/member-photos";
import { SquadChat } from "@/components/fan/squad-chat";
import { SquadMap } from "@/components/fan/squad-map";
import { SquadTitle } from "@/components/fan/squad-title";
import { SquadViewSwitch, type SquadView } from "@/components/fan/squad-view-switch";
import { SnapFeed } from "@/components/fan/snaps";
import { createClient } from "@/lib/supabase/server";

export default async function Page({ params, searchParams }: PageProps<"/squads/[id]">) {
  const { id } = await params;
  const requested = (await searchParams).view;
  const view: SquadView = requested === "photos" || requested === "map" ? requested : "chat";
  const supabase = await createClient();
  // un ID care nu e uuid dă eroare de la Postgres, deci tot 404
  const { data: squad } = await supabase
    .from("squads")
    .select("id, name, max_members, events(name, city), squad_members(joined_at, profiles(id, handle))")
    .eq("id", id)
    .maybeSingle();
  if (!squad) notFound();

  const members = squad.squad_members
    .toSorted((a, b) => a.joined_at.localeCompare(b.joined_at))
    .map((m) => m.profiles);

  return (
    <>
      {/* intrarea, o singură dată (Chat | Photos nu o reia): evenimentul, numele cuvânt cu cuvânt, stickerul se lipește,
          apoi membrii se întind din teanc (member-photos.tsx) */}
      <header className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 animate-rise text-label text-snow/70 uppercase">
            {squad.events.name} · {squad.events.city}
          </p>
          {/* mock: înlocuiește cu components/brand/Sticker (Design+Pitch) */}
          <p
            style={{ animationDelay: "150ms" }}
            className="flex shrink-0 -rotate-4 animate-stamp items-center gap-1 rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink"
          >
            <Users size={14} aria-hidden />
            {/* fără from: serverul scrie numărul real înainte de JS; cifra urcă doar dacă se schimbă la Chat ↔ Photos */}
            <CountUp value={members.length} /> of {squad.max_members} in
          </p>
        </div>
        <h1>
          <SquadTitle name={squad.name} rise />
        </h1>
      </header>

      {members.length > 0 && <SquadMembers squadId={squad.id} members={members} />}

      <SquadViewSwitch squadId={squad.id} view={view} />

      {/* key: la Chat ↔ Photos ↔ Map conținutul nou apare cu un fade (doar opacitate: nu mută composer-ul lipit de tab bar).
          key pe chat și poze: la trecerea directă de la un squad la altul, chatul și pozele pornesc goale, nu cu ale celuilalt */}
      <div key={view} className="flex animate-fade-in flex-col gap-4">
        {view === "photos" ? (
          <SnapFeed key={squad.id} source={{ kind: "squad", squadId: squad.id }} />
        ) : view === "map" ? (
          <SquadMap key={squad.id} squadId={squad.id} />
        ) : (
          <SquadChat key={squad.id} squadId={squad.id} handles={Object.fromEntries(members.map((m) => [m.id, m.handle]))} />
        )}
      </div>
    </>
  );
}
