"use client";

import { useEffect, useState } from "react";

// Camera din spate + microfon. Ecranul rămâne aprins cât e camera pornită: dacă se stinge, telefonul pierde camera și canalul.
export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: true,
      });
      setStream(media);
      setError(null);
    } catch {
      setError("Camera is blocked. Allow camera access and try again.");
    }
  }

  useEffect(() => () => stream?.getTracks().forEach((track) => track.stop()), [stream]);

  useEffect(() => {
    if (!stream || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const acquire = () =>
      navigator.wakeLock.request("screen").then((l) => (lock = l), () => {});
    const onVisible = () => document.visibilityState === "visible" && acquire();
    acquire();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      lock?.release();
    };
  }, [stream]);

  return { stream, error, start };
}
