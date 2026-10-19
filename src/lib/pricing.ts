import type { Region } from "@/lib/region";

/* Programme fees by pricing region. Amounts are whole rupees / whole dollars.
   Every programme is billed per block of 4 classes: ₹5,000 in India, US$100 everywhere else. */
export const PRICES_CONFIRMED = true;
export const CLASSES_PER_PAYMENT = 4;

const PER_4_CLASSES: Program["price"] = { IN: { currency: "INR", amount: 5000 }, INTL: { currency: "USD", amount: 100 } };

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
    billing: "per 4 classes",
    price: PER_4_CLASSES,
  },
  {
    id: "bollywood-contemporary",
    name: "Bollywood & Contemporary Vocals",
    level: "Beginner to intermediate · 10 weeks",
    billing: "per 4 classes",
    price: PER_4_CLASSES,
  },
  {
    id: "riyaz-professionals",
    name: "Riyaz for Working Professionals",
    level: "All levels · ongoing",
    billing: "per 4 classes",
    price: PER_4_CLASSES,
  },
  {
    id: "karaoke-pro",
    name: "Karaoke Pro",
    level: "Ages 7+ · 12 weeks · groups of 4–5",
    billing: "per 4 classes",
    price: PER_4_CLASSES,
  },
  {
    id: "kids-tune-factory",
    name: "Kids Tune Factory",
    level: "Ages 6–12 · 12 weeks · groups of 4–5",
    billing: "per 4 classes",
    price: PER_4_CLASSES,
  },
];

export const programById = (id: string) => PROGRAMS.find((p) => p.id === id);

export function formatPrice(amount: number, currency: "INR" | "USD") {
  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
}

export const REGION_LABEL: Record<Region, string> = { IN: "India · INR", INTL: "International · USD" };
