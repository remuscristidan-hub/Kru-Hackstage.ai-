"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/components/fan/initials";

type Photos = { viewerHasAccount: boolean; byId: Record<string, string | null> };
type MembersBody = { viewer_has_account: boolean; members: { profile_id: string; photo_url: string | null }[] };

// Pozele membrilor (contracte.md, Ghid §5): linkuri semnate de 10 minute, doar pentru cine are cont; altfel inițiale
export function useMemberPhotos(squadId: string) {
  const [photos, setPhotos] = useState<Photos | null>(null);
  const lastReload = useRef(0);

  const load = useCallback(() => {
    fetch(`/api/squads/${squadId}/members`, { cache: "no-store" })
      .then((res) => (res.ok ? (res.json() as Promise<MembersBody>) : null))
      .then((body) => {
        if (body) setPhotos({ viewerHasAccount: body.viewer_has_account, byId: Object.fromEntries(body.members.map((m) => [m.profile_id, m.photo_url])) });
      })
      // fără listă rămân inițialele, ca înainte
      .catch(() => {});
  }, [squadId]);

  useEffect(() => load(), [load]);

  // link expirat: o recitire cel mult la 30 s, ca o poză stricată să nu ceară lista în buclă
  const onBroken = useCallback(() => {
    if (Date.now() - lastReload.current < 30_000) return;
    lastReload.current = Date.now();
    load();
  }, [load]);

  return { photos, onBroken };
}

export function MemberAvatar({ handle, photo, onBroken }: { handle: string; photo: string | null | undefined; onBroken: () => void }) {
  return (
    <Avatar className="size-11">
      {/* AvatarImage e un <img> simplu: next/image ar cere remotePatterns în next.config (fișier comun) */}
      {photo && <AvatarImage src={photo} alt="" onLoadingStatusChange={(status) => status === "error" && onBroken()} />}
      <AvatarFallback className="bg-snow font-bold text-ink">{initials(handle)}</AvatarFallback>
    </Avatar>
  );
}

export function NoPhotosHint({ photos }: { photos: Photos | null }) {
  return photos?.viewerHasAccount === false ? <p className="text-body-sm text-snow/70">Make an account to see members&apos; photos.</p> : null;
}

// rândul de membri de pe pagina squad-ului (pagina e server component; pozele vin din browser, cu sesiunea fanului)
export function SquadMembers({ squadId, members }: { squadId: string; members: { id: string; handle: string }[] }) {
  const { photos, onBroken } = useMemberPhotos(squadId);
  return (
    <>
      <ul className="-mx-6 flex gap-3 overflow-x-auto px-6" aria-label="Members">
        {members.map((m) => (
          <li key={m.id} className="flex w-14 shrink-0 flex-col items-center gap-1">
            <MemberAvatar handle={m.handle} photo={photos?.byId[m.id]} onBroken={onBroken} />
            <span className="w-full truncate text-center text-tab">{m.handle}</span>
          </li>
        ))}
      </ul>
      <NoPhotosHint photos={photos} />
    </>
  );
}
