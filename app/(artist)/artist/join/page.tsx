import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ArtistJoin } from "@/components/artist/artist-join";
import { sessionArtist } from "@/lib/db/artist-auth";

export const metadata: Metadata = { title: "kru · I'm an artist" };

// Contul de artist (contracte.md, „Artiștii cu cont”). Un artist deja intrat merge direct pe dashboard-ul lui
export default async function Page() {
  if (await sessionArtist()) redirect("/artist");
  return (
    <main className="flex flex-1 flex-col items-center gap-8 px-6 py-12">
      <header className="flex w-full max-w-md flex-col gap-2">
        <span className="font-display text-display-sm">
          kru<span className="text-pink">.</span>
        </span>
        <h1 className="font-display text-title">I&apos;m an artist</h1>
        <p className="text-body-lg text-snow/70">Your own DROP dashboard, your page for fans and your nights in Discover.</p>
      </header>
      <ArtistJoin />
    </main>
  );
}
