import Link from "next/link";
import { notFound } from "next/navigation";
import { Camera, MessageCircle } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/components/fan/initials";
import { SquadChat } from "@/components/fan/squad-chat";
import { SnapFeed } from "@/components/fan/snaps";
import { createClient } from "@/lib/supabase/server";

export default async function Page({ params, searchParams }: PageProps<"/squads/[id]">) {
  const { id } = await params;
  const photos = (await searchParams).view === "photos";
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
      <header className="flex flex-col gap-2">
        <p className="text-label text-snow/70 uppercase">
          {squad.events.name} · {squad.events.city}
        </p>
        <h1 className="font-display text-display-sm uppercase">{squad.name}</h1>
        <p className="text-body-sm text-snow/70">
          {members.length} of {squad.max_members} in
        </p>
      </header>

      {members.length > 0 && (
        <ul className="-mx-6 flex gap-3 overflow-x-auto px-6" aria-label="Members">
          {members.map((m) => (
            <li key={m.id} className="flex w-14 shrink-0 flex-col items-center gap-1">
              <Avatar className="size-11">
                <AvatarFallback className="bg-snow font-bold text-ink">{initials(m.handle)}</AvatarFallback>
              </Avatar>
              <span className="w-full truncate text-center text-tab">{m.handle}</span>
            </li>
          ))}
        </ul>
      )}

      <nav aria-label="View" className="flex gap-2">
        {[
          { href: `/squads/${squad.id}` as const, label: "Chat", Icon: MessageCircle, on: !photos },
          { href: `/squads/${squad.id}?view=photos` as const, label: "Photos", Icon: Camera, on: photos },
        ].map(({ href, label, Icon, on }) => (
          <Link
            key={label}
            href={href}
            aria-current={on ? "page" : undefined}
            className={`flex min-h-11 items-center gap-2 rounded-full px-4 text-chip ${on ? "bg-lime text-ink" : "border border-pink"}`}
          >
            <Icon size={16} aria-hidden />
            {label}
          </Link>
        ))}
      </nav>

      {/* key: la trecerea directă de la un squad la altul, chatul și pozele pornesc goale, nu cu ale celuilalt */}
      {photos ? (
        <SnapFeed key={squad.id} source={{ kind: "squad", squadId: squad.id }} />
      ) : (
        <SquadChat key={squad.id} squadId={squad.id} handles={Object.fromEntries(members.map((m) => [m.id, m.handle]))} />
      )}
    </>
  );
}
