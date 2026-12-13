"use client";

import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isAuthRetryableFetchError, type User } from "@supabase/supabase-js";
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

  useEffect(() => {
    const supabase = createClient();
    let active = true;
    const check = (user: User | null | undefined) => {
      if (!active) return;
      if (location.pathname.startsWith("/a/")) return setAllowed(true);
      // un cont de artist nu e cont de fan (contracte.md, „Artiștii cu cont”): locul lui e dashboard-ul
      if (user?.app_metadata?.kru_artist === true) return router.replace("/artist");
      if (hasAccount(user)) return setAllowed(true);
      router.replace(`/account?next=${encodeURIComponent(location.pathname + location.search)}` as Route);
    };
    // la fiecare ecran nou: getSession citește sesiunea locală (și o reîmprospătează dacă a expirat).
    // Dacă reîmprospătarea pică din cauza rețelei (Wi-Fi-ul sălii), nu trimitem la sign-in, care oricum ar cere rețea
    supabase.auth.getSession().then(({ data, error }) => {
      if (isAuthRetryableFetchError(error)) return active && setAllowed(true);
      check(data.session?.user);
    });
    // „Delete my data” sau sesiunea închisă în alt tab
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") check(null);
    });
    return () => {
      active = false;
      data.subscription.unsubscribe();
    };
  }, [pathname, router]);

  return hold && !allowed ? null : children;
}
