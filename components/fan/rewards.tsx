"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  ArrowLeft,
  ChevronRight,
  Gift,
  Percent,
  Shirt,
  Sparkles,
  Ticket,
  Wine,
  type LucideIcon,
} from "lucide-react";
import {
  darkButton,
  outlineButton,
  primaryButton,
} from "@/components/fan/fan-button";
import { listRow } from "@/components/fan/me-row";

// Recompensele pe puncte (contracte.md §16): portofelul, catalogul și ce ai revendicat, din GET /api/me/rewards
type Reward = {
  id: string;
  title: string;
  description: string | null;
  kind: string;
  cost: number;
  stock: number | null;
  affordable: boolean;
};
type Redemption = {
  id: string;
  code: string;
  status: "active" | "used";
  used_at: string | null;
  reward: { title: string };
};
export type RewardsData = {
  wallet: { balance: number };
  rewards: Reward[];
  redemptions: Redemption[];
};

// la deschidere și la revenirea în aplicație, fără realtime. null = se citește; false = n-a mers (fără cont, eroare)
export function useRewards() {
  const [data, setData] = useState<RewardsData | null | false>(null);
  // un răspuns întârziat nu suprascrie unul mai nou
  const latest = useRef(0);

  const load = useCallback(async () => {
    const n = ++latest.current;
    const res = await fetch("/api/me/rewards", { cache: "no-store" }).catch(
      () => null,
    );
    const body = res?.ok
      ? ((await res.json().catch(() => null)) as RewardsData | null)
      : null;
    // o recitire picată (Wi-Fi-ul sălii) nu șterge ce era deja pe ecran
    if (n === latest.current) setData((old) => body ?? (old || false));
  }, []);

  useEffect(() => {
    load();
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [load]);

  return { data, load };
}

// rândul de pe Me; nu apare fără portofel (fără cont sau ruta nu răspunde)
export function RewardsRow({ data }: { data: RewardsData | null | false }) {
  if (!data) return null;
  return (
    <Link href="/me/rewards" className={listRow}>
      <Gift size={20} aria-hidden className="shrink-0 text-lime" />
      <span className="flex-1">Rewards</span>
      <span className="text-body-sm text-snow/70">
        {data.wallet.balance} pts
      </span>
      <ChevronRight size={20} aria-hidden className="shrink-0 text-snow/70" />
    </Link>
  );
}

const ICONS: Record<string, LucideIcon> = {
  drink: Wine,
  discount: Percent,
  merch: Shirt,
  upgrade: Sparkles,
  backstage: Ticket,
};
const ERRORS: Record<string, string> = {
  not_enough_points: "Not enough points yet.",
  out_of_stock: "This one is gone.",
  daily_limit: "5 a day. Come back tomorrow.",
};
const timeFormat = new Intl.DateTimeFormat("en-GB", {
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "Europe/Bucharest",
});

export function RewardsScreen() {
  const { data, load } = useRewards();
  // recompensa la care fanul a apăsat „Claim” și trebuie să confirme
  const [confirm, setConfirm] = useState<string | null>(null);
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  // codul arătat mare, cu QR: cel tocmai revendicat sau unul din „Your rewards”
  const [shown, setShown] = useState<{ code: string; title: string } | null>(
    null,
  );
  const top = useRef<HTMLElement>(null);

  useEffect(() => {
    if (shown) top.current?.scrollIntoView({ block: "start" });
  }, [shown]);

  async function claim(reward: Reward) {
    setClaiming(true);
    setError(null);
    const res = await fetch(`/api/rewards/${reward.id}/redeem`, {
      method: "POST",
    }).catch(() => null);
    const body = ((await res?.json().catch(() => null)) ?? {}) as {
      code?: string;
      reason?: string;
    };
    if (res?.status === 201 && body.code) {
      setConfirm(null);
      setShown({ code: body.code, title: reward.title });
    } else if (body.reason === "reward_not_found") {
      setConfirm(null);
    } else {
      setError({
        id: reward.id,
        text:
          (body.reason && ERRORS[body.reason]) ||
          "Couldn't claim it. Try again.",
      });
    }
    setClaiming(false);
    // soldul, stocul și „Your rewards” se schimbă: lista se recitește și după o eroare
    load();
  }

  return (
    <>
      <header ref={top} className="flex scroll-mt-14 flex-col gap-2">
        <Link
          href="/me"
          aria-label="Back to Me"
          className="flex size-11 items-center justify-center rounded-full border border-pink transition-transform duration-150 ease-out active:scale-90"
        >
          <ArrowLeft size={20} aria-hidden />
        </Link>
        <h1 className="font-display text-display-sm">Rewards</h1>
      </header>

      {shown && (
        <section
          aria-labelledby="code-title"
          className="flex animate-deal flex-col items-center gap-3 rounded-card bg-snow p-5 text-black"
        >
          <h2 id="code-title" className="text-label uppercase">
            {shown.title}
          </h2>
          <QRCodeSVG
            value={shown.code}
            size={192}
            marginSize={2}
            title={`QR code for ${shown.code}`}
          />
          <p className="font-display text-display-sm">{shown.code}</p>
          <p className="text-body font-bold">Show this code at the stand</p>
          <button className={darkButton} onClick={() => setShown(null)}>
            Done
          </button>
        </section>
      )}

      {data === null ? (
        <div aria-hidden className="h-44 rounded-card bg-snow/12" />
      ) : data === false ? (
        <>
          <p role="alert" className="text-body font-semibold text-pink">
            Couldn&apos;t load your rewards.
          </p>
          <button className={primaryButton} onClick={load}>
            Try again
          </button>
        </>
      ) : (
        <>
          <section
            aria-label="Your points"
            className="flex animate-rise flex-col gap-1 rounded-card bg-pink p-5 text-black"
          >
            <span className="text-label uppercase">Your points</span>
            <span className="font-display text-display-xl">
              {data.wallet.balance}
            </span>
            {data.wallet.balance === 0 ? (
              <>
                <span className="text-body font-bold">
                  Film a DROP to earn points.
                </span>
                <Link href="/drop" className={`${darkButton} mt-3`}>
                  Go to the DROP screen
                </Link>
              </>
            ) : (
              <span className="text-body font-bold">
                10 per night you film · +50 when your squad wins the night · +20
                after your first clip
              </span>
            )}
          </section>

          <section
            aria-labelledby="catalog-title"
            className="flex flex-col gap-2"
          >
            <h2
              id="catalog-title"
              className="text-label text-snow/70 uppercase"
            >
              Spend your points
            </h2>
            <ul className="flex flex-col gap-2">
              {data.rewards.map((r) => {
                const Icon = ICONS[r.kind] ?? Gift;
                return (
                  <li
                    key={r.id}
                    className="flex flex-col gap-3 rounded-card bg-ink p-5"
                  >
                    <div className="flex items-center gap-3">
                      <Icon
                        size={22}
                        aria-hidden
                        className="shrink-0 text-lime"
                      />
                      <span className="flex min-w-0 flex-1 flex-col">
                        <span className="font-display text-title-sm">
                          {r.title}
                        </span>
                        {r.description && (
                          <span className="text-body-sm text-snow/70">
                            {r.description}
                          </span>
                        )}
                      </span>
                      {r.stock !== null && r.stock < 10 && (
                        <span className="shrink-0 rounded-sticker bg-lime px-3 py-1.5 text-chip font-bold text-ink">
                          {r.stock} left
                        </span>
                      )}
                    </div>
                    {confirm === r.id ? (
                      <div className="flex animate-fade-in flex-col gap-2">
                        <p className="text-body">
                          Spend {r.cost} points on {r.title}?
                        </p>
                        <button
                          className={primaryButton}
                          disabled={claiming}
                          onClick={() => claim(r)}
                        >
                          {claiming ? "Claiming…" : `Claim · ${r.cost} pts`}
                        </button>
                        <button
                          className={outlineButton}
                          disabled={claiming}
                          onClick={() => setConfirm(null)}
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        className={primaryButton}
                        disabled={!r.affordable}
                        onClick={() => (setError(null), setConfirm(r.id))}
                      >
                        Claim · {r.cost} pts
                      </button>
                    )}
                    {error?.id === r.id && (
                      <p
                        role="alert"
                        className="text-body font-semibold text-pink"
                      >
                        {error.text}
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="mine-title" className="flex flex-col gap-2">
            <h2 id="mine-title" className="text-label text-snow/70 uppercase">
              Your rewards
            </h2>
            {data.redemptions.length === 0 ? (
              <p className="text-body text-snow/70">Nothing claimed yet.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {data.redemptions.map((x) => (
                  <li
                    key={x.id}
                    className="flex items-center gap-3 rounded-tile bg-ink px-4 py-3"
                  >
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate font-bold">
                        {x.reward.title}
                      </span>
                      <span className="font-display text-title-sm">
                        {x.code}
                      </span>
                      <span className="text-body-sm text-snow/70">
                        {x.status === "used" && x.used_at
                          ? `Used · ${timeFormat.format(new Date(x.used_at))}`
                          : "Ready to use"}
                      </span>
                    </span>
                    {x.status === "active" && (
                      <button
                        className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-pink px-4 text-chip font-bold"
                        onClick={() =>
                          setShown({ code: x.code, title: x.reward.title })
                        }
                      >
                        Show
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </>
  );
}
