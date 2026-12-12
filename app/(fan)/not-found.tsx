import Link from "next/link";
import { primaryButton } from "@/components/fan/fan-button";

// Un QR vechi sau un link de squad greșit ajunge aici, nu pe 404-ul alb al Next.
export default function NotFound() {
  return (
    // o singură intrare discretă, cu CSS: pagina vine de pe server, înainte de JS
    <main className="flex flex-1 animate-rise flex-col gap-4 px-6 pt-14 pb-8">
      <p className="text-label text-snow/70 uppercase">Not found</p>
      <h1 className="font-display text-display-sm">This squad or event isn&apos;t here anymore.</h1>
      <p className="text-body text-snow/70">Pick another one from the events list.</p>
      <Link href="/discover" className={primaryButton}>
        Back to events
      </Link>
    </main>
  );
}
