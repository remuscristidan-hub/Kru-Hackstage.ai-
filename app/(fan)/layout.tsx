import { Bricolage_Grotesque, Schibsted_Grotesk } from "next/font/google";
import "./kru-mock.css";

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
      {children}
    </div>
  );
}
