"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "motion/react";
import { X } from "lucide-react";
import { CountUp } from "@/components/fan/count-up";
import { primaryButton } from "@/components/fan/fan-button";
import { MemberAvatar, NoPhotosHint, useMemberPhotos } from "@/components/fan/member-photos";
import { exit, slow, staggerDelay } from "@/components/fan/motion";
import { createClient } from "@/lib/supabase/client";

type Preview = {
  name: string;
  maxMembers: number;
  tags: string[];
  event: string;
  members: { id: string; handle: string }[];
};

// Preview la squad (contracte.md, Ghid pentru Frontend §5): squad-ul văzut fără să intri în el.
// <dialog> nativ: focus în interior, Esc închide, fundalul nu mai primește click-uri.
export function SquadPreview({ squadId, onClose }: { squadId: string; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const { photos, onBroken } = useMemberPhotos(squadId);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [closing, setClosing] = useState(false);
  const reduce = useReducedMotion();

  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal();
    let active = true;
    createClient()
      .from("squads")
      .select("name, max_members, vibe_tags, events(name, city), squad_members(joined_at, profiles(id, handle))")
      .eq("id", squadId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !data) return setError(true);
        setPreview({
          name: data.name,
          maxMembers: data.max_members,
          tags: data.vibe_tags,
          event: `${data.events.name} · ${data.events.city}`,
          members: data.squad_members
            .toSorted((a, b) => a.joined_at.localeCompare(b.joined_at))
            .map((m) => m.profiles),
        });
      })
      // o eroare în mapare lăsa skeleton-ul pe ecran pentru totdeauna
      .then(undefined, () => active && setError(true));
    return () => {
      active = false;
    };
  }, [squadId, attempt]);

  // sheet-ul coboară întâi, apoi se închide dialogul (close → onClose îl scoate din pagină).
  // La reduced motion nu e nimic de așteptat
  const dismiss = () => {
    if (reduce) return ref.current?.close();
    setClosing(true);
    // plasă de siguranță: un dialog modal rămas deschis în afara ecranului ar bloca toată pagina. close() pe unul închis nu face nimic
    setTimeout(() => ref.current?.close(), 400);
  };

  const full = preview ? preview.members.length >= preview.maxMembers : false;
  // bara „X of Y in”: plină la squad-ul plin (și la max_members 0, ca să nu împartă la zero)
  const fill = preview && preview.maxMembers > 0 ? Math.min(preview.members.length / preview.maxMembers, 1) : 1;

  return (
    <motion.dialog
      ref={ref}
      // urcă de jos (duration-slow, ease-enter) și coboară la închidere (duration-fast, ease-exit)
      initial={{ y: "100%" }}
      animate={{ y: closing ? "100%" : "0%" }}
      transition={closing ? exit : slow}
      onAnimationComplete={() => closing && ref.current?.close()}
      // Esc (și „înapoi” pe Android) trec prin aceeași coborâre; dacă browserul nu lasă amânarea, se închide direct
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onClose={onClose}
      // pe telefon nu există Esc: un tap pe fundal închide sheet-ul
      onClick={(e) => {
        // Enter / VoiceOver pe un buton din sheet dă un click cu coordonate 0: doar click-ul pe dialogul însuși contează
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientY < box.top || e.clientY > box.bottom || e.clientX < box.left || e.clientX > box.right) dismiss();
      }}
      aria-label={preview ? `${preview.name} preview` : "Squad preview"}
      // fundalul se întunecă treptat și se luminează la loc când sheet-ul coboară
      className={`mx-auto mt-auto mb-0 w-full max-w-140 rounded-t-sheet bg-ink p-6 text-snow backdrop:animate-fade-in backdrop:bg-black/70 backdrop:transition-opacity backdrop:duration-150 motion-reduce:backdrop:animate-none ${closing ? "backdrop:opacity-0" : ""}`}
      style={{ paddingBottom: "max(32px, env(safe-area-inset-bottom))" }}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-label text-snow/70 uppercase">{preview?.event ?? "Squad"}</p>
            {preview ? (
              <h2 className="animate-fade-in font-display text-title uppercase">{preview.name}</h2>
            ) : (
              <div aria-hidden className="h-7.5 w-40 rounded-sticker bg-snow/12" />
            )}
          </div>
          <button
            onClick={dismiss}
            aria-label="Close preview"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-pink transition-transform duration-150 ease-out active:scale-90 motion-reduce:active:scale-100"
          >
            <X size={20} aria-hidden />
          </button>
        </div>

        {error ? (
          <>
            <p role="alert" className="text-body font-semibold text-pink">
              Couldn&apos;t load this squad.
            </p>
            <button
              className={primaryButton}
              onClick={() => {
                setError(false);
                setAttempt((n) => n + 1);
              }}
            >
              Try again
            </button>
          </>
        ) : !preview ? (
          <div className="h-32 rounded-tile bg-snow/12" />
        ) : (
          <>
            <div className="flex flex-col gap-2">
              <p className="text-body-lg">
                <CountUp value={preview.members.length} from={0} className="font-display text-title-sm" /> of {preview.maxMembers} in
                {full && " · Full"}
              </p>
              {/* ProgressBar (componente.md): pista închisă, umplerea lime crește din stânga după ce urcă sheet-ul */}
              <div aria-hidden className="h-2 overflow-hidden rounded-full bg-black">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: fill }}
                  transition={{ ...slow, delay: 0.15 }}
                  className="h-full origin-left bg-lime"
                />
              </div>
            </div>
            {preview.tags.length > 0 && (
              <ul className="flex flex-wrap gap-2" aria-label="Vibe">
                {preview.tags.map((tag) => (
                  <li key={tag} className="rounded-full border border-pink px-3 py-1.5 text-chip">
                    {tag}
                  </li>
                ))}
              </ul>
            )}
            {preview.members.length === 0 ? (
              <p className="text-body text-snow/70">No one here yet. Be the first.</p>
            ) : (
              <ul className="flex flex-col gap-2" aria-label="Members">
                {/* membrii vin pe rând, ca niște cărți împărțite pe masă (stagger de 50 ms, după bara de sus) */}
                {preview.members.map((m, i) => (
                  <li
                    key={m.id}
                    style={{ animationDelay: `${0.15 + staggerDelay(i)}s` }}
                    className="flex min-h-14 animate-deal items-center gap-3 rounded-tile bg-black px-3 py-1.5"
                  >
                    <MemberAvatar handle={m.handle} photo={photos?.byId[m.id]} onBroken={onBroken} />
                    <span className="truncate font-bold">{m.handle}</span>
                  </li>
                ))}
              </ul>
            )}
            <NoPhotosHint photos={photos} />
            {!full && (
              <Link href={`/join/${squadId}`} className={primaryButton}>
                Join squad
              </Link>
            )}
          </>
        )}
      </div>
    </motion.dialog>
  );
}
