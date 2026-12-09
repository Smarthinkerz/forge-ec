// Natural-language campaign builder. Turns a free-text brief into a structured
// CampaignDraft via the AI layer (mock provider works with no keys).
import { z } from "zod";
import { selectProvider } from "@/lib/ai/router";
import type { AdChannel, CampaignDraft } from "@/lib/channels/types";
import { t, type Locale } from "@/lib/i18n";

const LANGUAGE_NAME: Record<Locale, string> = { en: "English", ar: "Arabic", ja: "Japanese" };

/** Draft instructions; the name and audience are written in the viewer's language. */
export function campaignDraftSystem(language: Locale = "en"): string {
  const lang = LANGUAGE_NAME[language] ?? LANGUAGE_NAME.en;
  return `You are a paid media strategist. Convert the brief into a structured campaign. Write name and audience in ${lang}; objective stays one of conversions, traffic, awareness, catalog_sales. Output strict JSON {name, objective, budgetDaily, audience}.`;
}

const draftSchema = z.object({
  name: z.string(),
  objective: z.enum(["conversions", "traffic", "awareness", "catalog_sales"]).default("conversions"),
  budgetDaily: z.number().min(1).default(50),
  audience: z.string().default(""),
});

/** sample: written by the keyless mock provider (placeholder, not a plan from the brief). */
export type DraftResult = CampaignDraft & { sample: boolean };

export async function draftCampaign(text: string, channel: AdChannel, currency = "USD", language: Locale = "en"): Promise<DraftResult> {
  const provider = selectProvider();
  const res = await provider.complete({
    task: "campaign_draft",
    json: true,
    system: campaignDraftSystem(language),
    prompt: `BRIEF: ${text}\nCHANNEL: ${channel}\nReturn a concise campaign name, an objective, a sensible daily budget (number), and a one-line audience definition.`,
    maxTokens: 400,
  });
  const match = res.text.match(/\{[\s\S]*\}/);
  const parsed = draftSchema.parse(JSON.parse(match ? match[0] : res.text));
  const sample = res.provider === "mock";
  // A sample draft gets a neutral placeholder name in the viewer's language
  // instead of an English name that reads like a plan made from the brief.
  const name = sample ? t(language, "campaigns.draftSampleName") : parsed.name;
  return { ...parsed, name, channel, currency, sample };
}
