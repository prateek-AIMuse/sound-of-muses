import type { Metadata, Viewport } from "next";
import { Open_Sans, Playfair_Display } from "next/font/google";
import "./globals.css";

const display = Playfair_Display({ weight: ["600", "700"], subsets: ["latin"], variable: "--font-display", display: "swap" });
const body = Open_Sans({ subsets: ["latin"], variable: "--font-body", display: "swap" });

export const metadata: Metadata = {
  title: "Riyaz Tracker | Sound of Muses Academy",
  description: "Log your riyaz, practise with the tanpura and earn weekly stars.",
};
export const viewport: Viewport = { themeColor: "#1b1a45", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${body.variable}`}>
      <body>{children}</body>
    </html>
  );
}
