import type { Region } from "@/lib/region";

/* Programme fees by pricing region. Amounts are whole rupees / whole dollars.
   SAMPLE PRICES: replace these with the academy's real fees before taking payments. */
export const PRICES_CONFIRMED = false;

export type Program = {
  id: string;
  name: string;
  level: string;
  billing: string;
  price: Record<Region, { currency: "INR" | "USD"; amount: number }>;
};

export const PROGRAMS: Program[] = [
  {
    id: "hindustani-foundations",
    name: "Foundations of Hindustani Vocals",
    level: "Beginner · 12 weeks",
    billing: "full course",
    price: { IN: { currency: "INR", amount: 9000 }, INTL: { currency: "USD", amount: 180 } },
  },
  {
    id: "bollywood-contemporary",
    name: "Bollywood & Contemporary Vocals",
    level: "Beginner to intermediate · 10 weeks",
    billing: "full course",
    price: { IN: { currency: "INR", amount: 7500 }, INTL: { currency: "USD", amount: 150 } },
  },
  {
    id: "riyaz-professionals",
    name: "Riyaz for Working Professionals",
    level: "All levels · ongoing",
    billing: "per month",
    price: { IN: { currency: "INR", amount: 3000 }, INTL: { currency: "USD", amount: 60 } },
  },
];

export const programById = (id: string) => PROGRAMS.find((p) => p.id === id);

export function formatPrice(amount: number, currency: "INR" | "USD") {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

export const REGION_LABEL: Record<Region, string> = { IN: "India · INR", INTL: "International · USD" };
