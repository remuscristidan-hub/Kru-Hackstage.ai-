import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil, Play } from "lucide-react";
import { AI_CREDIT, AiChip } from "@/components/fan/ai-chip";
import { ArtistFollow } from "@/components/fan/artist-follow";
import { dayAndMonth, formatEventDate, isAhead } from "@/components/fan/event-date";
import { outlineButton } from "@/components/fan/fan-button";
import { initials } from "@/components/fan/initials";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { createClient } from "@/lib/supabase/server";

// Pagina publică a artistului (contracte.md, „Artiștii cu cont”): poza sau inițialele, numele, genul, câți fani îl
// urmăresc și Follow, serile care urmează și montajele DROP gata. Se vede și fără cont (linkul pe care artistul
// îl dă fanilor); Follow cere cont. Artistul cu cont are „Edit”. Totul se citește ca anon, din tabelele publice.
const getArtist = async (handle: string) => {
  const supabase = await createClient();
  const { data } = await supabase
    .from("artists")
    .select("id, name, handle, genre, bio, photo_path, photo_credit")
    .eq("handle", decodeURIComponent(handle).toLowerCase())
    .maybeSingle();
  return data;
};

export async function generateMetadata({ params }: PageProps<"/a/[handle]">): Promise<Metadata> {
  const artist = await getArtist((await params).handle);
  return { title: artist ? `${artist.name} · kru` : "kru" };
}

export default async function Page({ params }: PageProps<"/a/[handle]">) {
  const artist = await getArtist((await params).handle);
  if (!artist) notFound();

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const signedIn = claims?.claims?.is_anonymous === false;
  const [{ data: lineup }, { data: drops }, { data: member }] = await Promise.all([
    supabase
      .from("event_artists")
      .select("billing, events(id, name, venue, city, starts_at, ends_at, cover_path, cover_credit)")
      .eq("artist_id", artist.id),
    supabase
      .from("drops")
      .select("id, starts_at, events(name, city), drop_edits(status, video_path)")
      .eq("artist_id", artist.id)
      .order("starts_at", { ascending: false })
      .limit(20),
    // RLS: un cont își vede doar rândul lui din artist_members, deci un rând = pagina e a ta
    signedIn
      ? supabase.from("artist_members").select("artist_id").eq("artist_id", artist.id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const own = Boolean(member);
  const nights = (lineup ?? [])
    .flatMap((row) => (row.events && isAhead(row.events.ends_at) ? [{ ...row.events, headliner: row.billing === 1 }] : []))
    .toSorted((a, b) => a.starts_at.localeCompare(b.starts_at));
  // doar montajele gata și cu video, ca în „Your drops” de pe dashboard
  const montages = (drops ?? []).flatMap((d) =>
    d.drop_edits?.status === "ready" && d.drop_edits.video_path
      ? [
          {
            id: d.id,
            event: d.events ? `${d.events.name} · ${d.events.city}` : "",
            date: d.starts_at ? formatEventDate(d.starts_at) : "",
            url: supabase.storage.from("drop-edits").getPublicUrl(d.drop_edits.video_path).data.publicUrl,
          },
        ]
      : [],
  );

  return (
    <div className="flex flex-col gap-6">
      <Link
        href="/discover"
        aria-label="Back to Discover"
        className="flex size-11 items-center justify-center rounded-full border border-snow/20 transition-transform duration-150 active:scale-90"
      >
        <ArrowLeft size={20} aria-hidden />
      </Link>

      <header className="flex animate-rise flex-col gap-4">
        <div className="flex items-center gap-4">
          <Avatar className="size-22">
            {artist.photo_path && <AvatarImage src={artist.photo_path} alt="" />}
            <AvatarFallback className="bg-lime font-display text-title text-ink">{initials(artist.name)}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col gap-1">
            <h1 className="font-display text-title break-words">{artist.name}</h1>
            <p className="truncate text-body-sm text-snow/70">@{artist.handle}</p>
            {artist.genre && (
              <span className="self-start rounded-full border border-snow/20 px-3 py-1 text-chip">{artist.genre}</span>
            )}
          </div>
        </div>
        {artist.photo_path && artist.photo_credit && (
          <p className="text-body-sm text-snow/70">
            Photo: {artist.photo_credit === AI_CREDIT ? <AiChip /> : artist.photo_credit}
          </p>
        )}
        {artist.bio && <p className="text-body whitespace-pre-line">{artist.bio}</p>}
        <ArtistFollow artistId={artist.id} handle={artist.handle} own={own} />
        {own && (
          <Link href="/artist/profile" className={outlineButton}>
            <Pencil size={18} aria-hidden />
            Edit
          </Link>
        )}
      </header>

      <section aria-labelledby="nights-title" className="flex flex-col gap-3">
        <h2 id="nights-title" className="text-label text-snow/70 uppercase">
          Next nights
        </h2>
        {nights.length === 0 ? (
          <p className="text-body text-snow/70">No nights coming up yet.</p>
        ) : (
          <ul role="list" className="-mx-6 grid grid-cols-3 gap-1">
            {nights.map((n) => {
              const { day, month } = dayAndMonth(n.starts_at);
              return (
                <li key={n.id}>
                  <Link href={`/discover/${n.id}`} className="relative block transition-transform duration-150 active:scale-97">
                    {n.cover_path ? (
                      // eslint-disable-next-line @next/next/no-img-element -- afișul din public/, ca în Discover
                      <img src={n.cover_path} alt={`${n.name} poster`} className="aspect-4/5 w-full bg-black object-cover" />
                    ) : (
                      <span className={`flex aspect-4/5 w-full flex-col justify-between overflow-hidden p-3 ${n.headliner ? "bg-ink" : "border border-snow/20 bg-black"}`}>
                        <span className="flex flex-col">
                          <span className={`font-display text-display-md tabular-nums ${n.headliner ? "text-lime" : "text-pink"}`}>{day}</span>
                          <span className="text-label uppercase">{month}</span>
                        </span>
                        <span className="flex min-w-0 flex-col">
                          <span className="line-clamp-2 text-body font-bold">{n.name}</span>
                          <span className="truncate text-body-sm text-snow/70">{n.city}</span>
                        </span>
                      </span>
                    )}
                    {n.cover_credit === AI_CREDIT && <AiChip className="absolute top-3 left-2" />}
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="drops-title" className="flex flex-col gap-3">
        <h2 id="drops-title" className="text-label text-snow/70 uppercase">
          DROPs
        </h2>
        {montages.length === 0 ? (
          <p className="text-body text-snow/70">No DROP videos yet. They show up here after a night.</p>
        ) : (
          <ul role="list" className="flex flex-col gap-4">
            {montages.map((m) => (
              <li key={m.id} className="flex flex-col gap-2">
                <div className="relative overflow-hidden rounded-card bg-black">
                  {/* #t=0.1: Safari arată primul cadru doar cu un timp de start */}
                  <video src={`${m.url}#t=0.1`} controls playsInline preload="metadata" className="aspect-9/16 w-full object-cover" />
                  {/* montajul e tăiat de AI: eticheta stă pe video (Art. 9.2) */}
                  <span className="absolute top-3 left-3 flex items-center gap-1.5 rounded-full bg-black px-3 py-1.5 text-chip">
                    <Play size={14} aria-hidden className="fill-current text-lime" />
                    AI edit
                  </span>
                </div>
                <p className="flex flex-col">
                  <span className="text-body font-bold">{m.event}</span>
                  <span className="text-body-sm text-snow/70">{m.date}</span>
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
