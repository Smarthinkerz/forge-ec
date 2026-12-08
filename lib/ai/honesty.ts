// Shared rule for every prompt that writes customer facing copy. Without real
// reviews, sales figures, offers or deadlines from the merchant, a model can
// only make them up, so each copy prompt forbids them.
export function noInventedClaims(sources = "the title and description"): string {
  return `Use only facts from ${sources}. Do not invent reviews, ratings, testimonials, customer or sales numbers, statistics, awards, discounts, prices or deadlines.`;
}

export const NO_INVENTED_CLAIMS = noInventedClaims();
