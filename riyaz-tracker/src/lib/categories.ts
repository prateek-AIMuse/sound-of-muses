/* The five Riyaz categories, always shown in this order: practice screen, manual entry, reports and exports. */
export const CATEGORIES = ["warmup", "seven_notes", "alankars", "bandish", "song"] as const;
export type Category = (typeof CATEGORIES)[number];

export type CategoryInfo = {
  label: string;
  detailLabel: string;          // what the optional detail field asks for
  detailPlaceholder: string;
  hasRaag?: boolean;            // Bandish also asks for the raag
};

export const CATEGORY_INFO: Record<Category, CategoryInfo> = {
  warmup: { label: "Warmup", detailLabel: "Warmup exercise", detailPlaceholder: "e.g. Omkar, lip trills, breathing" },
  seven_notes: { label: "7 Notes", detailLabel: "Scale or swara pattern", detailPlaceholder: "e.g. Ascending and descending Sa Re Ga Ma Pa Dha Ni" },
  alankars: { label: "Alankars", detailLabel: "Alankar name, number or pattern", detailPlaceholder: "e.g. Alankar 3, Sa Re Ga, Re Ga Ma…" },
  bandish: { label: "Bandish", detailLabel: "Bandish title", detailPlaceholder: "e.g. Eri aali piya bina", hasRaag: true },
  song: { label: "Song", detailLabel: "Song title", detailPlaceholder: "e.g. Lag jaa gale" },
};

export const isCategory = (v: unknown): v is Category => typeof v === "string" && (CATEGORIES as readonly string[]).includes(v);
export const categoryLabel = (c: Category) => CATEGORY_INFO[c].label;

/* Sorts anything with a category into the academy's display order */
export const byCategoryOrder = <T extends { category: Category }>(a: T, b: T) => CATEGORIES.indexOf(a.category) - CATEGORIES.indexOf(b.category);
