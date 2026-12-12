"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { primaryButton } from "@/components/fan/fan-button";
import { initials } from "@/components/fan/initials";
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
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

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

  const full = preview ? preview.members.length >= preview.maxMembers : false;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      // pe telefon nu există Esc: un tap pe fundal închide sheet-ul
      onClick={(e) => {
        // Enter / VoiceOver pe un buton din sheet dă un click cu coordonate 0: doar click-ul pe dialogul însuși contează
        if (e.target !== e.currentTarget) return;
        const box = e.currentTarget.getBoundingClientRect();
        if (e.clientY < box.top || e.clientY > box.bottom || e.clientX < box.left || e.clientX > box.right) e.currentTarget.close();
      }}
      aria-label={preview ? `${preview.name} preview` : "Squad preview"}
      className="mx-auto mt-auto mb-0 w-full max-w-140 rounded-t-sheet bg-ink p-6 text-snow backdrop:bg-black"
      style={{ paddingBottom: "max(32px, env(safe-area-inset-bottom))" }}
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            <p className="text-label text-snow/70 uppercase">{preview?.event ?? "Squad"}</p>
            {preview ? (
              <h2 className="font-display text-title uppercase">{preview.name}</h2>
            ) : (
              <div aria-hidden className="h-7.5 w-40 rounded-sticker bg-snow/12" />
            )}
          </div>
          <button
            onClick={() => ref.current?.close()}
            aria-label="Close preview"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-pink"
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
            <p className="text-body-lg tabular-nums">
              {preview.members.length} of {preview.maxMembers} in{full && " · Full"}
            </p>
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
                {preview.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-3">
                    <Avatar className="size-11">
                      <AvatarFallback className="bg-snow font-bold text-ink">{initials(m.handle)}</AvatarFallback>
                    </Avatar>
                    <span className="truncate font-bold">{m.handle}</span>
                  </li>
                ))}
              </ul>
            )}
            {!full && (
              <Link href={`/join/${squadId}`} className={primaryButton}>
                Join squad
              </Link>
            )}
          </>
        )}
      </div>
    </dialog>
  );
}
