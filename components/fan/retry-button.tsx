"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { primaryButton } from "@/components/fan/fan-button";

// Pattern-ul de eroare (componente.md): textul roșu și acțiunea „Try again”. Pe paginile de server, refresh-ul refă citirea.
export function RetryButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button className={primaryButton} disabled={pending} onClick={() => startTransition(() => router.refresh())}>
      {pending ? "Loading…" : "Try again"}
    </button>
  );
}
