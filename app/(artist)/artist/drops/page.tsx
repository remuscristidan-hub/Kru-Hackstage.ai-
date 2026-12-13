import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { ArtistDrops } from "@/components/artist/artist-drops";
import { MotionRoot } from "@/components/fan/motion-root";
import { sessionArtist } from "@/lib/db/artist-auth";
import { DEMO_ARTIST_ID } from "@/lib/db/demo";
import { createClient } from "@/lib/supabase/server";

// Montajele artistului (contracte.md, Ghid §14). Numele vine doar din DB, după ID.
// Artistul cu cont își vede montajele lui; fără cont de artist, cele ale artistului demo
export default async function Page() {
  const supabase = await createClient();
  const artistId = (await sessionArtist())?.artistId ?? DEMO_ARTIST_ID;
  const { data: artist } = await supabase.from("artists").select("name").eq("id", artistId).maybeSingle();

  return (
    <main className="flex flex-1 flex-col gap-6 px-10 py-7">
      <header className="flex items-center gap-4">
        <Link
          href="/artist"
          aria-label="Back to the DROP dashboard"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-pink transition-transform duration-150 ease-out active:scale-90"
        >
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <div className="flex min-w-0 flex-col">
          {artist && <span className="truncate text-label text-snow/70 uppercase">{artist.name}</span>}
          <h1 className="font-display text-display-sm">Your drops</h1>
        </div>
      </header>
      {/* reduced motion pentru motion/react (iconița de la Copy), ca în aplicația de fan */}
      <MotionRoot>
        <ArtistDrops artistId={artistId} />
      </MotionRoot>
    </main>
  );
}
