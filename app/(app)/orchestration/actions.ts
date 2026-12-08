"use server";
import { withAiBudget, clip } from "@/lib/ai/budget";
import { simulateFlow, FLOW_TEMPLATES } from "@/lib/funnel/flows";
import { getMessagingAdapter } from "@/lib/messaging/registry";
import { generateLandingVariants } from "@/lib/funnel/landing";
import { parseFlowSim } from "@/lib/validation/actions";
import { isAdLanguage } from "@/lib/creative/types";

export async function simulateFlowAction(flowIdIn: unknown, providerIn: unknown) {
  const parsed = parseFlowSim(flowIdIn, providerIn);
  if (!parsed.ok) throw new Error(parsed.error);
  const { flowId, provider } = parsed;
  const template = FLOW_TEMPLATES.find((f) => f.id === flowId) ?? FLOW_TEMPLATES[0];
  const adapter = getMessagingAdapter(provider);
  const audience = await adapter.getAudienceSize({});
  // Enroll a realistic slice of the audience based on the trigger.
  const enrolled = Math.round(audience * (flowId === "welcome" ? 0.6 : flowId === "abandoned_cart" ? 0.12 : 0.3));
  // The sandbox adapter returns a fixed example audience and the simulation uses
  // typical rates, so the result is an illustration, not a forecast.
  const sample = adapter.provider === "mock";
  return { template, projection: simulateFlow(template, enrolled), provider: adapter.provider, sample };
}

export async function generateLandingAction(productTitle: unknown, productDescription: unknown, language?: unknown) {
  const lang = isAdLanguage(language) ? language : "en";
  return withAiBudget(() => generateLandingVariants({ productTitle: clip(productTitle, 200), productDescription: clip(productDescription), language: lang }, 2));
}
