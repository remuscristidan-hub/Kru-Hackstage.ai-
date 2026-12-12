"use client"; // error boundary = Client Component

import Link from "next/link";
import { outlineButton, primaryButton } from "@/components/fan/fan-button";

// Fără el, o eroare de server arăta ecranul implicit al Next, alb, în afara aplicației.
// În versiunea asta de Next, error.tsx primește retry (nu reset): node_modules/next/dist/docs/.../error.md
export default function Error({ retry }: { error: unknown; retry: () => void }) {
  return (
    <main className="flex flex-1 flex-col gap-4 px-6 pt-14">
      <p className="text-label text-snow/70 uppercase">Something broke</p>
      <h1 className="font-display text-display-sm">This screen didn&apos;t load.</h1>
      <p className="text-body text-snow/70">Check your connection, then try again.</p>
      <button className={primaryButton} onClick={() => retry()}>
        Try again
      </button>
      <Link href="/discover" className={outlineButton}>
        Back to events
      </Link>
    </main>
  );
}
