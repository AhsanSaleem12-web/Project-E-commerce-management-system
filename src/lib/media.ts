// Presentation-only assets. The database has no image or theme columns, so the
// storefront maps product SKUs and category slugs to the photos in /public.
// A product without an entry falls back to a neutral image.

export type AuraWorld = "obsidian" | "emerald" | "ruby";

export const AURA_WORLDS: Record<AuraWorld, { name: string; subtitle: string; bgImage: string; description: string }> = {
  obsidian: {
    name: "Obsidian Black",
    subtitle: "Shadow, Precision & Stillness",
    bgImage: "/images/aura/obsidian-fabric.jpg",
    description:
      "Deep charcoal folds and scattered champagne reflections define our core world of automatic timepieces, monochrome silk, and onyx accents.",
  },
  emerald: {
    name: "Royal Emerald",
    subtitle: "Botanical Satin & Luminous Depth",
    bgImage: "/images/aura/royal-emerald.jpg",
    description:
      "Luminous jade gradients across dark forest-green satin folds—housing our botanical extraits and woven emerald silks.",
  },
  ruby: {
    name: "Ruby Crimson",
    subtitle: "Warm Intensity & Liquid Highlights",
    bgImage: "/images/aura/ruby-crimson.jpg",
    description:
      "Glossy ruby-red liquid reflections cascading over burgundy depth—the dramatic signature world of ember parfums, garnet cufflinks, and crimson silks.",
  },
};

const P = "/images/products/";

const PRODUCT_MEDIA: Record<string, { images: string[]; aura: AuraWorld }> = {
  "LV-WAT-001": { images: [P + "watch-obsidian.jpg", P + "watch-calibre-back.jpg"], aura: "obsidian" },
  "LV-WAT-002": { images: [P + "watch-tourbillon-front.jpg", P + "watch-tourbillon-dial.jpg", P + "watch-calibre-back.jpg"], aura: "obsidian" },
  "LV-WAT-003": { images: [P + "watch-cigar-cedar.jpg", P + "watch-calibre-back.jpg"], aura: "obsidian" },
  "LV-WAT-004": { images: [P + "watch-frost.jpg"], aura: "obsidian" },
  "LV-WAT-005": { images: [P + "watch-snow.jpg"], aura: "obsidian" },
  "LV-PRF-001": { images: [P + "perfume-emerald-veil.jpg", P + "perfume-vine-oil.jpg"], aura: "emerald" },
  "LV-PRF-002": { images: [P + "perfume-ruby-ember.jpg"], aura: "ruby" },
  "LV-PRF-003": { images: [P + "perfume-cigar-amber.jpg", P + "perfume-atelier.jpg"], aura: "obsidian" },
  "LV-PRF-004": { images: [P + "perfume-obsidian-flacon.jpg", P + "perfume-atelier.jpg"], aura: "obsidian" },
  "LV-PRF-005": { images: [P + "perfume-snow-mist.jpg"], aura: "obsidian" },
  "LV-PRF-006": { images: [P + "perfume-vine-oil.jpg"], aura: "emerald" },
  "LV-TIE-001": { images: [P + "tie-emerald-vine.jpg"], aura: "emerald" },
  "LV-TIE-002": { images: [P + "tie-cedar-noir.jpg"], aura: "obsidian" },
  "LV-TIE-003": { images: [P + "tie-ruby-crimson.jpg"], aura: "ruby" },
  "LV-TIE-004": { images: [P + "tie-obsidian-dot.jpg"], aura: "obsidian" },
  "LV-TIE-005": { images: [P + "tie-snow-silver.jpg"], aura: "obsidian" },
  "LV-CUF-001": { images: [P + "cufflinks-obsidian-gold.jpg"], aura: "obsidian" },
  "LV-CUF-002": { images: [P + "cufflinks-frostline.jpg"], aura: "obsidian" },
  "LV-CUF-003": { images: [P + "cufflinks-ruby-ember.jpg"], aura: "ruby" },
};

const CATEGORY_IMAGES: Record<string, string> = {
  watches: P + "watch-obsidian.jpg",
  ties: P + "tie-cedar-noir.jpg",
  cufflinks: P + "cufflinks-obsidian-gold.jpg",
  perfumes: P + "perfume-emerald-veil.jpg",
};

const FALLBACK_IMAGE = "/images/aura/obsidian-fabric.jpg";

// Placeholder photos for products that have no photo of their own: we reuse an
// existing photo from the same kind of product, picked from the SKU prefix
// (LV-WAT = watch, LV-PRF = perfume, LV-TIE = tie, LV-CUF = cufflinks).
const PLACEHOLDER_POOLS: Record<string, string[]> = {
  WAT: ["watch-obsidian", "watch-frost", "watch-snow", "watch-cigar-cedar", "watch-tourbillon-front"].map((n) => `${P}${n}.jpg`),
  PRF: ["perfume-emerald-veil", "perfume-ruby-ember", "perfume-cigar-amber", "perfume-obsidian-flacon", "perfume-snow-mist", "perfume-atelier"].map((n) => `${P}${n}.jpg`),
  TIE: ["tie-emerald-vine", "tie-cedar-noir", "tie-ruby-crimson", "tie-obsidian-dot", "tie-snow-silver"].map((n) => `${P}${n}.jpg`),
  CUF: ["cufflinks-obsidian-gold", "cufflinks-frostline", "cufflinks-ruby-ember"].map((n) => `${P}${n}.jpg`),
};
const ALL_PLACEHOLDERS = Object.values(PLACEHOLDER_POOLS).flat();

function placeholderFor(sku: string): string {
  const kind = sku.split("-")[1] || "";
  const pool = PLACEHOLDER_POOLS[kind] || ALL_PLACEHOLDERS;
  // same SKU always gets the same picture
  let hash = 0;
  for (const ch of sku) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return pool[hash % pool.length] || FALLBACK_IMAGE;
}

export function productImages(sku: string): string[] {
  return PRODUCT_MEDIA[sku]?.images || [placeholderFor(sku)];
}

export function productImage(sku: string): string {
  return productImages(sku)[0];
}

export function productAura(sku: string): AuraWorld {
  return PRODUCT_MEDIA[sku]?.aura || "obsidian";
}

export function categoryImage(slug: string): string {
  return CATEGORY_IMAGES[slug] || placeholderFor(`LV-${slug.toUpperCase()}`);
}

export const PAKISTANI_CITIES = [
  "Karachi", "Lahore", "Islamabad", "Rawalpindi", "Faisalabad",
  "Multan", "Gujranwala", "Sialkot", "Peshawar", "Quetta",
];
