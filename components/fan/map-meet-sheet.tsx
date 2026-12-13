"use client";

import { useEffect, useRef } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { Flag, X } from "lucide-react";
import { ZONES } from "@/components/fan/festival-zones";
import { enter, exit } from "@/components/fan/motion";

type Props = {
  open: boolean;
  // zona salvată în squad_meetups (aria-pressed)
  current: string | null;
  // zona tocmai aleasă, cât se salvează: pastila lime sare pe ea înainte să răspundă baza
  picked: string | null;
  error: string | null;
  onPick: (key: string, i: number) => void;
  onClose: () => void;
};

// Sheet-ul pentru punctul de întâlnire: urcă de jos cu cele 6 zone. E fixed, deci se randează
// în afara elementelor cu transform (altfel s-ar ancora de ele, nu de ecran)
export function MeetSheet({ open, ...panel }: Props) {
  const reduce = useReducedMotion();
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="backdrop"
          aria-hidden
          onClick={panel.onClose}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: reduce ? { duration: 0 } : exit }}
          transition={reduce ? { duration: 0 } : enter}
          className="fixed inset-0 z-20 mx-auto w-full max-w-140 bg-black/60"
        />
      )}
      {open && <Panel key="panel" {...panel} />}
    </AnimatePresence>
  );
}

function Panel({ current, picked, error, onPick, onClose }: Omit<Props, "open">) {
  const ref = useRef<HTMLDivElement>(null);
  const shown = picked ?? current;

  // la deschidere focusul intră în sheet, pe zona de acum, iar pagina de dedesubt nu se mai derulează cu degetul.
  // La închidere focusul revine la buton, fără derulare: harta rămâne la zona aleasă
  useEffect(() => {
    const back = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const first = ref.current?.querySelector<HTMLElement>('[aria-pressed="true"]') ?? ref.current?.querySelector<HTMLElement>("button");
    first?.focus({ preventScroll: true });
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflow;
      back?.focus({ preventScroll: true });
    };
  }, []);

  // aria-modal: Escape închide, Tab rămâne în sheet. tabIndex -1 pe dialog: un tap pe marginea lui ține focusul înăuntru
  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") return onClose();
    if (e.key !== "Tab") return;
    const items = ref.current?.querySelectorAll<HTMLElement>("button");
    if (!items?.length) return;
    const [first, last] = [items[0], items[items.length - 1]];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  return (
    <motion.div
      ref={ref}
      role="dialog"
      aria-modal="true"
      aria-labelledby="meet-sheet-title"
      tabIndex={-1}
      onKeyDown={onKeyDown}
      initial={{ y: "100%" }}
      animate={{ y: 0 }}
      exit={{ y: "100%", transition: exit }}
      transition={enter}
      className="fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-140 flex-col rounded-t-sheet bg-ink p-6"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-col gap-1">
            <h2 id="meet-sheet-title" className="font-display text-title">
              Set the meet point
            </h2>
            <p className="text-body text-snow/70">Your squad sees it on the map right away.</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="flex size-11 shrink-0 items-center justify-center rounded-full border border-snow/20 transition-transform duration-150 active:scale-90"
          >
            <X size={20} aria-hidden />
          </button>
        </div>
        <div role="group" aria-label="Set the meet point" aria-busy={picked !== null} className="grid grid-cols-2 gap-2">
          {ZONES.map((zone, i) => {
            const on = shown === zone.key;
            return (
              <button
                key={zone.key}
                onClick={() => onPick(zone.key, i)}
                aria-pressed={current === zone.key}
                className="relative flex min-h-14 items-center justify-between gap-2 rounded-tile bg-snow/12 px-4 text-left transition-transform duration-150 ease-out active:scale-97"
              >
                {on && <motion.span layoutId="meet-choice" aria-hidden transition={enter} className="absolute inset-0 rounded-tile bg-lime" />}
                <span className={`relative text-body font-bold transition-colors duration-250 ${on ? "text-ink" : ""}`}>{zone.name}</span>
                {/* steagul bate cât se salvează */}
                {on && <Flag size={18} aria-hidden className={`relative shrink-0 text-ink ${picked ? "animate-beat" : ""}`} />}
              </button>
            );
          })}
        </div>
        {error && (
          <p key={error} role="alert" className="animate-shake text-body font-semibold text-pink">
            {error}
          </p>
        )}
      </div>
      {/* bara de home a iPhone-ului */}
      <div aria-hidden style={{ height: "env(safe-area-inset-bottom)" }} />
    </motion.div>
  );
}
