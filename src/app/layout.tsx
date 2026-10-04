import type { Metadata } from "next";
import { Hind, IBM_Plex_Mono, Rozha_One } from "next/font/google";
import "./globals.css";

const display = Rozha_One({ weight: "400", subsets: ["latin", "devanagari"], variable: "--font-display", display: "swap" });
const body = Hind({ weight: ["400", "500", "600"], subsets: ["latin", "devanagari"], variable: "--font-body", display: "swap" });
const mono = IBM_Plex_Mono({ weight: ["400", "500"], subsets: ["latin"], variable: "--font-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Sound of Muses Academy | Indian Music Reimagined",
  description:
    "Sound of Muses Academy is a global platform to discover and learn authentic Indian music, blending tradition with modern technology.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
