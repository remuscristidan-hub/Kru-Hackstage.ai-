import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// iconița: logo-ul kru (public/brand/logo/png/sizes), ca în app/(fan)/layout.tsx, și pe /artist și restul rutelor;
// app/favicon.ico e același logo, în format .ico
export const metadata: Metadata = {
  title: "kru",
  description:
    "kru turns the crowd into the artist's camera crew: press DROP, every fan films the same 15 seconds, and AI cuts one video.",
  icons: {
    icon: [
      { url: "/brand/logo/png/sizes/kru-icon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/logo/png/sizes/kru-icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: { url: "/brand/logo/png/sizes/kru-icon-180.png", sizes: "180x180" },
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
