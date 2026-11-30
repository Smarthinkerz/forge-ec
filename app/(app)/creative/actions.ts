"use server";
import { withAiBudget } from "@/lib/ai/budget";
import { generateCreative } from "@/lib/creative/generate";
import { parseCreativeInput } from "@/lib/validation/actions";

/**
 * Generates one ad creative. Arguments are untrusted: channel and format must
 * be known values, text is clipped, and any caller supplied brand profile is
 * dropped (the default brand is used).
 */
export async function generateCreativeAction(input: unknown) {
  const parsed = parseCreativeInput(input);
  if (!parsed.ok) throw new Error(parsed.error);
  const i = parsed.input;
  return withAiBudget(() => generateCreative({
    productTitle: i.productTitle,
    productDescription: i.productDescription,
    price: i.price || undefined,
    channel: i.channel,
    format: i.format,
  }));
}
