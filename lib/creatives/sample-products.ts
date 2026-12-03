// lib/creatives/sample-products.ts
// Client safe: the product shape and the labeled samples the creative studio
// falls back to when an org has no catalog to use.

export interface StudioProduct {
  title: string;
  description: string;
  /** Formatted price, empty when unknown. */
  price: string;
}

/** Labeled sample products, shown only when the org has no catalog to use. */
export const SAMPLE_PRODUCTS: StudioProduct[] = [
  { title: "Merino Wool Crew Sweater", description: "Soft, breathable everyday knit.", price: "$89" },
  { title: "Trailrunner GTX Shoes", description: "Waterproof running shoe for any terrain.", price: "$145" },
  { title: "Ceramic Pour Over Set", description: "Single origin brewing, café at home.", price: "$54" },
];
