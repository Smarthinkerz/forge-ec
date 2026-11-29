"use server";
import { withAiBudget, clip } from "@/lib/ai/budget";
import { generateCreative, type GenerateInput } from "@/lib/creative/generate";
export async function generateCreativeAction(input: GenerateInput) {
  return withAiBudget(() => generateCreative({ ...input, productTitle: clip(input.productTitle, 200), productDescription: clip(input.productDescription) }));
}
