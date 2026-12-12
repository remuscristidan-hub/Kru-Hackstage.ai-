import type { Metadata } from "next";
import { Bricolage_Grotesque, Schibsted_Grotesk } from "next/font/google";
// mock: aceleași tokens N3a ca aplicația de fan, până le pune Design+Pitch în app/globals.css
import "../(fan)/kru-mock.css";

export const metadata: Metadata = { title: "kru · DROP" };

const bricolage = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], weight: "800", variable: "--font-bricolage" });
const schibsted = Schibsted_Grotesk({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-schibsted",
});

export default function ArtistLayout({ children }: LayoutProps<"/">) {
  return (
    // kru-fan: aceleași variabile shadcn, focus vizibil și text-wrap ca în aplicația de fan
    <div className={`kru-fan ${bricolage.variable} ${schibsted.variable} flex min-h-dvh flex-col bg-black font-body text-snow`}>
      {children}
    </div>
  );
}
