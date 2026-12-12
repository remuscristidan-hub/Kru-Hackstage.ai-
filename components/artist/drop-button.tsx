"use client";

import { useState } from "react";

// DropButton (componente.md): cerc de 204, fundal punk (lime în paleta N3a), inel de 18 px snow care pulsează 18% → 32%,
// „DROP” în Bricolage 800, 50 px, ink. Mărimile fixe sunt cele din specificație, doar aici
export function DropButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  // fiecare apăsare care pleacă spre server trimite o undă din buton; key nou = unda pornește din nou
  const [wave, setWave] = useState(0);

  return (
    // isolate: inelul stă sub buton, dar deasupra fundalului paginii
    <div className="relative isolate">
      {/* aria-disabled, nu disabled: butonul apăsat cu tastatura nu pierde focusul cât pornește drop-ul */}
      <button
        type="button"
        onClick={() => {
          if (disabled) return;
          setWave((n) => n + 1);
          onClick();
        }}
        aria-disabled={disabled}
        className="peer relative flex size-51 items-center justify-center rounded-full bg-lime text-ink transition-transform duration-150 ease-out active:scale-97 aria-disabled:cursor-not-allowed aria-disabled:opacity-60 aria-disabled:active:scale-100 motion-reduce:transition-none"
      >
        <span className="font-display text-[50px] leading-none tracking-tight">DROP</span>
      </button>
      {/* snow 32% cu opacitatea animată între 0,5625 și 1, adică 18% → 32% */}
      <span
        aria-hidden
        className="pointer-events-none absolute -inset-4.5 -z-10 animate-drop-pulse rounded-full bg-snow/32 peer-aria-disabled:animate-none peer-aria-disabled:opacity-0 motion-reduce:animate-none"
      />
      {/* unda de șoc: două inele lime, al doilea la 150 ms. Cardul din jur le taie (overflow-hidden).
          opacity-0: fără animație (reduced motion) inelele nu se văd deloc */}
      {wave > 0 && (
        <span key={wave} aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <span className="absolute inset-0 animate-ripple rounded-full border-4 border-lime opacity-0" />
          <span style={{ animationDelay: "150ms" }} className="absolute inset-0 animate-ripple rounded-full border-2 border-lime opacity-0" />
        </span>
      )}
    </div>
  );
}
