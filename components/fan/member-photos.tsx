"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { initials } from "@/components/fan/initials";
import { slow, staggerDelay } from "@/components/fan/motion";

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

// un membru în rând ocupă w-14 + gap-3 (68 px); în teanc, fiecare iese 12 px de sub cel de deasupra
const STEP = 68;
const PEEK = 12;

// rândul de membri de pe pagina squad-ului (pagina e server component; pozele vin din browser, cu sesiunea fanului).
// La prima vedere membrii stau într-un teanc (primul deasupra) și se întind pe rând, după titlu. Fundalul black
// al fiecăruia acoperă numele din teanc, ca înainte de hidratare textele să nu se suprapună.
// La reduced motion, MotionRoot îi pune direct pe loc. isolate: z-index-urile nu trec peste composer-ul chatului
export function SquadMembers({ squadId, members }: { squadId: string; members: { id: string; handle: string }[] }) {
  const { photos, onBroken } = useMemberPhotos(squadId);
  return (
    <>
      <ul className="isolate -mx-6 flex gap-3 overflow-x-auto px-6" aria-label="Members">
        {members.map((m, i) => (
          <motion.li
            key={m.id}
            initial={{ x: -i * (STEP - PEEK) }}
            animate={{ x: 0 }}
            transition={{ ...slow, delay: 0.3 + staggerDelay(i) }}
            style={{ zIndex: members.length - i }}
            className="relative flex w-14 shrink-0 flex-col items-center gap-1 bg-black"
          >
            <MemberAvatar handle={m.handle} photo={photos?.byId[m.id]} onBroken={onBroken} />
            <span className="w-full truncate text-center text-tab">{m.handle}</span>
          </motion.li>
        ))}
      </ul>
      <NoPhotosHint photos={photos} />
    </>
  );
}
