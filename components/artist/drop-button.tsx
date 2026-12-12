"use client";

// DropButton (componente.md): cerc de 204, fundal punk (lime în paleta N3a), inel de 18 px snow care pulsează 18% → 32%,
// „DROP” în Bricolage 800, 50 px, ink. Mărimile fixe sunt cele din specificație, doar aici
export function DropButton({ onClick, disabled }: { onClick: () => void; disabled: boolean }) {
  return (
    // isolate: inelul stă sub buton, dar deasupra fundalului paginii
    <div className="relative isolate">
      {/* aria-disabled, nu disabled: butonul apăsat cu tastatura nu pierde focusul cât pornește drop-ul */}
      <button
        type="button"
        onClick={() => !disabled && onClick()}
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
    </div>
  );
}
