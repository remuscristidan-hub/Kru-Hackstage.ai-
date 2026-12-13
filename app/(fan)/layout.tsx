import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Schibsted_Grotesk } from "next/font/google";
import { MotionRoot } from "@/components/fan/motion-root";
import "./kru-mock.css";

// cover: fără el, env(safe-area-inset-*) e 0 pe iPhone și tab bar-ul nu ocolește bara de home.
// themeColor = tokenul black din kru-mock.css: bara Safari se potrivește cu aplicația, nu rămâne albă deasupra ei
// titlul din app/layout.tsx e încă cel din scaffold („Create Next App”), iar fișierul e comun
// iconița: logo-ul kru (public/brand/logo/png/sizes), pe telefon și în tab-ul browserului
export const metadata: Metadata = {
  title: "kru",
  icons: {
    icon: [
      { url: "/brand/logo/png/sizes/kru-icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/logo/png/sizes/kru-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/brand/logo/png/sizes/kru-icon-180.png", sizes: "180x180" },
  },
};

export const viewport: Viewport = { viewportFit: "cover", themeColor: "#0b0b0b" };

const bricolage = Bricolage_Grotesque({ subsets: ["latin", "latin-ext"], weight: "800", variable: "--font-bricolage" });
const schibsted = Schibsted_Grotesk({
  subsets: ["latin", "latin-ext"],
  weight: ["500", "600", "700"],
  variable: "--font-schibsted",
});

export default function FanLayout({ children }: LayoutProps<"/">) {
  return (
    <div
      className={`kru-fan ${bricolage.variable} ${schibsted.variable} mx-auto flex min-h-dvh w-full max-w-140 flex-col bg-black font-body text-snow`}
    >
      <MotionRoot>{children}</MotionRoot>
    </div>
  );
}
