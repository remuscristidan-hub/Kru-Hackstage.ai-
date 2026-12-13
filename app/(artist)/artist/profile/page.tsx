import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { ArtistProfileForm } from "@/components/artist/artist-profile-form";
import { sessionArtist } from "@/lib/db/artist-auth";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "kru · Your artist page" };

// „Edit” pe pagina publică a artistului (contracte.md, „Artiștii cu cont”). Doar cu cont de artist
export default async function Page() {
  const me = await sessionArtist();
  if (!me) redirect("/artist/join");
  const supabase = await createClient();
  const { data: artist } = await supabase.from("artists").select("name, handle, bio, genre").eq("id", me.artistId).maybeSingle();
  if (!artist) redirect("/artist");

  return (
    <main className="flex flex-1 flex-col items-center gap-8 px-6 py-12">
      <header className="flex w-full max-w-md flex-col gap-4">
        <Link
          href="/artist"
          aria-label="Back to the DROP dashboard"
          className="flex size-11 shrink-0 items-center justify-center rounded-full border border-pink transition-transform duration-150 ease-out active:scale-90"
        >
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <div className="flex flex-col gap-1">
          <span className="text-label text-snow/70 uppercase">@{artist.handle}</span>
          <h1 className="font-display text-title">{artist.name}</h1>
        </div>
      </header>
      <ArtistProfileForm handle={artist.handle} bio={artist.bio} genre={artist.genre} />
    </main>
  );
}
