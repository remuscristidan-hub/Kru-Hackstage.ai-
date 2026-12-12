"use client";

import { useEffect, useRef, useState } from "react";
import type { FanProfile } from "@/hooks/use-join-squad";

export const CLIP_MS = 15_000;

type Drop = { dropId: string; startsAt: number };
export type DropPhase = "ready" | "countdown" | "recording" | "uploading" | "sent" | "error";

// iOS Safari scoate mp4, Chrome webm. Contractul le acceptă pe amândouă.
function pickFormat() {
  const mimeType =
    ["video/mp4", "video/webm;codecs=vp9,opus", "video/webm"].find((t) =>
      MediaRecorder.isTypeSupported(t),
    ) ?? "";
  return { mimeType, ext: mimeType.startsWith("video/mp4") ? "mp4" : "webm" };
}

function recordClip(stream: MediaStream, mimeType: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    recorder.ondataavailable = (e) => e.data.size > 0 && chunks.push(e.data);
    recorder.onstop = () => resolve(new Blob(chunks, { type: recorder.mimeType }));
    recorder.onerror = () => reject(new Error("recorder failed"));
    recorder.start(1000);
    setTimeout(() => recorder.state !== "inactive" && recorder.stop(), CLIP_MS);
  });
}

// mock: înlocuiește cu POST /api/drops/[id]/clips { squad_id, ext, duration_ms } → { path, token },
// apoi supabase.storage.from("drop-clips").uploadToSignedUrl(path, token, clip) (Backend, lib/supabase)
async function uploadClip(dropId: string, squadId: string, clip: Blob, ext: string, durationMs: number) {
  void [dropId, squadId, clip, ext, durationMs];
  await new Promise((resolve) => setTimeout(resolve, 800));
}

export function useDrop(stream: MediaStream | null, profile: FanProfile | null | undefined) {
  const [drop, setDrop] = useState<Drop | null>(null);
  const [phase, setPhase] = useState<DropPhase>("ready");
  const [now, setNow] = useState(0);
  const clipRef = useRef<{ blob: Blob; ext: string; durationMs: number } | null>(null);

  // mock: înlocuiește cu supabase.channel(`drop:${event_id}`): presence.track({ profile_id, squad_id })
  // și on("broadcast", { event: "countdown" }) → onCountdown({ drop_id, starts_at })
  function onCountdown(dropId: string, startsAt: number) {
    setNow(Date.now());
    setDrop({ dropId, startsAt });
    setPhase("countdown");
  }
  const simulateDrop = () => onCountdown(crypto.randomUUID(), Date.now() + 3000);

  async function send() {
    if (!drop || !profile || !clipRef.current) return;
    const { blob, ext, durationMs } = clipRef.current;
    setPhase("uploading");
    try {
      await uploadClip(drop.dropId, profile.squadId, blob, ext, durationMs);
      setPhase("sent");
    } catch {
      setPhase("error");
    }
  }

  useEffect(() => {
    if (phase !== "countdown" && phase !== "recording") return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (!drop || !stream) return;
    const timer = setTimeout(async () => {
      setPhase("recording");
      const { mimeType, ext } = pickFormat();
      const started = performance.now();
      try {
        const blob = await recordClip(stream, mimeType);
        clipRef.current = { blob, ext, durationMs: Math.round(performance.now() - started) };
      } catch {
        setPhase("error");
        return;
      }
      await send();
    }, Math.max(0, drop.startsAt - Date.now()));
    return () => clearTimeout(timer);
    // send citește drop și profile din același render; nu vrem să repornim filmarea când se schimbă
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drop, stream]);

  const secondsLeft = drop
    ? Math.max(0, Math.ceil(((phase === "countdown" ? drop.startsAt : drop.startsAt + CLIP_MS) - now) / 1000))
    : 0;

  return { phase, secondsLeft, simulateDrop, retry: send };
}
