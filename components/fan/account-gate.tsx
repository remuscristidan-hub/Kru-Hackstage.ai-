"use client";

import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isAuthRetryableFetchError, type User } from "@supabase/supabase-js";
import { demoAccount, forgetDemoAccount } from "@/hooks/use-account";
import { hasAccount } from "@/hooks/use-join-squad";
import { createClient } from "@/lib/supabase/client";

// Aplicația de fan merge doar cu cont: fără sesiune sau cu una anonimă, fanul ajunge în fluxul de cont
// și revine aici după. Excepții: /account și /join (sunt chiar fluxul), dashboard-ul /artist (proiectorul) și
// pagina publică a unui artist, /a/[handle] (linkul pe care artistul îl dă fanilor; Follow cere oricum cont).
// Gardul adevărat e în bază (RLS cere cont); aici e doar drumul fanului.
// hold: nu arată ecranul până nu știm (pe /drop, ca o sesiune fără cont să nu primească cererea de cameră)
export function AccountGate({ children, hold = false }: { children: React.ReactNode; hold?: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const [allowed, setAllowed] = useState(false);
  // contul demo se face acum: ecranul așteaptă, ca să nu citească nimic fără sesiune
  const [entering, setEntering] = useState(false);

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    const check = (user: User | null | undefined) => {
      if (!active) return;
      if (location.pathname.startsWith("/a/")) return setAllowed(true);
      // un cont de artist nu e cont de fan (contracte.md, „Artiștii cu cont”): locul lui e dashboard-ul
      if (user?.app_metadata?.kru_artist === true) return router.replace("/artist");
      if (hasAccount(user)) return setAllowed(true);
      // jurizarea (contracte.md §18): cât e pornit KRU_DEMO_FANS, serverul face pe loc un cont demo; altfel, contul obișnuit
      setEntering(true);
      demoAccount().then((ok) => {
        // și după un ecran nou: altfel „Getting you in…” ar rămâne, dacă noul ecran găsește deja contul
        setEntering(false);
        if (!active) return;
        if (!ok) return router.replace(`/account?next=${encodeURIComponent(location.pathname + location.search)}` as Route);
        setAllowed(true);
        // paginile de server s-au randat fără sesiune: le refacem cu contul nou
        router.refresh();
      });
    };
    // la fiecare ecran nou: getSession citește sesiunea locală (și o reîmprospătează dacă a expirat).
    // Dacă reîmprospătarea pică din cauza rețelei (Wi-Fi-ul sălii), nu trimitem la sign-in, care oricum ar cere rețea
    supabase.auth.getSession().then(({ data, error }) => {
      if (isAuthRetryableFetchError(error)) return active && setAllowed(true);
      check(data.session?.user);
    });
    // „Delete my data” sau sesiunea închisă în alt tab
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event !== "SIGNED_OUT") return;
      forgetDemoAccount();
      check(null);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [pathname, router]);

  if (entering) return <p role="status" className="text-body text-snow/70">Getting you in…</p>;
  return hold && !allowed ? null : children;
}
