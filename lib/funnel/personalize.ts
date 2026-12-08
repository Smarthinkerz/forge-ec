// Onsite personalization. Maps a visitor segment to an explainable message/offer.
export type Segment = "new" | "returning" | "cart_abandoner" | "vip";
export interface Personalization { segment: Segment; headline: string; offer: string; cta: string; reasoning: string; }

const RULES: Record<Segment, Omit<Personalization, "segment">> = {
  new: { headline: "Welcome! Glad you found us", offer: "Free shipping on your first order", cta: "Start shopping",
    reasoning: "No prior visits: lower the barrier to a first purchase with a low cost shipping incentive." },
  returning: { headline: "Picking up where you left off", offer: "Curated picks based on your browsing", cta: "See your picks",
    reasoning: "Known visitor with history: personalized merchandising beats blanket discounts and protects margin." },
  cart_abandoner: { headline: "Your cart is waiting", offer: "10% off if you complete checkout today", cta: "Complete my order",
    reasoning: "High purchase intent but stalled: a short, time limited incentive recovers the cart without teaching shoppers to wait for discounts." },
  vip: { headline: "Early access, just for you", offer: "VIP early access and loyalty points", cta: "Shop the drop",
    reasoning: "High lifetime value customer: reward with status and access rather than discounts to preserve margin and loyalty." },
};

export function personalize(segment: Segment): Personalization {
  return { segment, ...RULES[segment] };
}

// The sample offers above are examples only: ForgeEC never promises a discount,
// free shipping or points the merchant has not set. The merchant types the real
// offer; until then the preview shows the example and labels it as one.
export const MAX_OFFER_LENGTH = 80;

export function cleanOffer(input: string): string {
  return input.replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, MAX_OFFER_LENGTH);
}

export function previewOffer(merchantOffer: string, sampleOffer: string): { text: string; isExample: boolean } {
  const own = cleanOffer(merchantOffer);
  return own ? { text: own, isExample: false } : { text: sampleOffer, isExample: true };
}
