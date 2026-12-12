"use client";

import { useEffect, useState } from "react";

// 720p: 15 s ies ~5 MB în loc de 12 MB (contracte.md, Realtime), ca 10 telefoane pe același Wi-Fi să urce la timp
const VIDEO = { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } };

// fanul trebuie să știe ce să facă, nu doar că „nu merge”
function cameraError(err: unknown) {
  const name = (err as { name?: string }).name;
  if (name === "NotAllowedError") return "Camera is blocked. Allow camera access in your browser settings, then try again.";
  if (name === "NotReadableError") return "Another app is using the camera. Close it, then try again.";
  return "Couldn't start the camera. Try again.";
}

// Camera din spate + microfon. Ecranul rămâne aprins cât e camera pornită: dacă se stinge, telefonul pierde camera și canalul.
export function useCamera() {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function start() {
    // în browserele din Instagram, TikTok etc. nu există mediaDevices
    if (!navigator.mediaDevices?.getUserMedia) {
      setError("This browser can't film. Open the link in Safari or Chrome.");
      return;
    }
    try {
      let media: MediaStream;
      try {
        media = await navigator.mediaDevices.getUserMedia({ video: VIDEO, audio: true });
      } catch {
        // fără microfon (sau cu microfonul refuzat separat) filmăm măcar imaginea;
        // dacă e refuzată camera, și încercarea asta pică, iar fanul vede mesajul potrivit
        media = await navigator.mediaDevices.getUserMedia({ video: VIDEO });
      }
      setStream(media);
      setError(null);
    } catch (err) {
      setError(cameraError(err));
    }
  }

  useEffect(() => () => stream?.getTracks().forEach((track) => track.stop()), [stream]);

  // sistemul poate opri camera (alt app, ecran blocat): fără asta, fanul rămânea pe „You're in” cu viewfinder-ul negru
  useEffect(() => {
    const video = stream?.getVideoTracks()[0];
    if (!video) return;
    const onEnded = () => {
      setStream(null);
      setError("The camera stopped. Turn it back on to stay in the DROP.");
    };
    video.addEventListener("ended", onEnded);
    return () => video.removeEventListener("ended", onEnded);
  }, [stream]);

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
