import type { Metadata } from "next";
import { Open_Sans, Playfair_Display, Rozha_One } from "next/font/google";
import "./globals.css";

/* Brand type from soundofmusesacademy.com: Playfair Display headings, Open Sans text.
   Rozha One supplies Devanagari (सा रे ग म), which Playfair doesn't cover. */
const display = Playfair_Display({ weight: ["400", "600", "700"], subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Open_Sans({ weight: ["400", "500", "600", "700"], subsets: ["latin"], variable: "--font-body", display: "swap" });
const deva = Rozha_One({ weight: "400", subsets: ["devanagari"], variable: "--font-deva", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://soundofmuses.soundofmuses.workers.dev"),
  title: "Sound of Muses Academy | Live 1:1 Indian music classes",
  description:
    "Live 1:1 online classes in Hindustani classical, semi-classical and Bollywood vocals with award-winning vocalist Himangi Vishwaroop. For kids and adults, anywhere in the world.",
  openGraph: {
    title: "Sound of Muses Academy",
    description: "Understand music. Find your voice. Live 1:1 online vocal classes with Himangi Vishwaroop.",
    images: [{ url: "/images/og-image.jpg", width: 1200, height: 630, alt: "Himangi Vishwaroop singing on stage" }],
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${deva.variable}`}>
      <body>{children}</body>
    </html>
  );
}
