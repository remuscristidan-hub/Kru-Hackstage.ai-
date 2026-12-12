import { FriendViewSwitch } from "@/components/fan/friend-view-switch";
import { Friends } from "@/components/fan/friends";
import { SnapFeed } from "@/components/fan/snaps";

// Prietenii și pozele pentru prieteni (contracte.md, Ghid §12), doar cu cont (gardul e în layout-ul tab-urilor)
export default async function Page({ searchParams }: PageProps<"/friends">) {
  // feed-ul de poze e prima vedere; lista de oameni e la ?view=people
  const photos = (await searchParams).view !== "people";
  return (
    <>
      <h1 className="font-display text-display-sm">Friends</h1>
      <FriendViewSwitch photos={photos} />
      {/* People ↔ Photos: template.tsx nu se reface la ?view=, deci conținutul nou intră cu un fade (doar opacitate) */}
      <div key={photos ? "photos" : "people"} className="flex animate-fade-in flex-col gap-4">
        {photos ? <SnapFeed source={{ kind: "friends" }} /> : <Friends />}
      </div>
    </>
  );
}
