import Link from "next/link";
import { Camera, Users } from "lucide-react";
import { Friends } from "@/components/fan/friends";
import { SnapFeed } from "@/components/fan/snaps";

// Prietenii și pozele pentru prieteni (contracte.md, Ghid §12), doar cu cont (gardul e în layout-ul tab-urilor)
export default async function Page({ searchParams }: PageProps<"/friends">) {
  const photos = (await searchParams).view === "photos";
  return (
    <>
      <h1 className="font-display text-display-sm">Friends</h1>
      <nav aria-label="View" className="flex gap-2">
        {[
          { href: "/friends" as const, label: "People", Icon: Users, on: !photos },
          { href: "/friends?view=photos" as const, label: "Photos", Icon: Camera, on: photos },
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
      {photos ? <SnapFeed source={{ kind: "friends" }} /> : <Friends />}
    </>
  );
}
