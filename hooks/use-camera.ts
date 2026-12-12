"use client";

import { useEffect, useState } from "react";

// Camera din spate + microfon. Ecranul rămâne aprins cât e camera pornită: dacă se stinge, telefonul pierde camera și canalul.
export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    try {
      const media = await navigator.mediaDevices.getUserMedia({
        // 720p: 15 s ies ~5 MB în loc de 12 MB (contracte.md, Realtime), ca 10 telefoane pe același Wi-Fi să urce la timp
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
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
