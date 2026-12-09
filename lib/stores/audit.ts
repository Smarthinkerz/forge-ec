// lib/stores/audit.ts
import { z } from "zod";
import { selectProvider } from "@/lib/ai/router";
import type { Locale } from "@/lib/i18n";

const LANGUAGE_NAME: Record<Locale, string> = { en: "English", ar: "Arabic", ja: "Japanese" };

const auditSchema = z.object({
  score: z.number().min(0).max(100),
  summary: z.string(),
  findings: z
    .array(
      z.object({
        area: z.string(),
        severity: z.enum(["high", "medium", "low"]),
        finding: z.string(),
        recommendation: z.string(),
      }),
    )
    .default([]),
});
/**
 * source: "ai" when a real provider wrote the audit, "sample" when the keyless
 * mock did (placeholder text, score not shown), "none" when no audit ran.
 */
export type AuditSource = "ai" | "sample" | "none";
export type SiteAudit = z.infer<typeof auditSchema> & { source: AuditSource };

/** The audit instructions, with the summary and findings in the viewer's language. */
export function siteAuditSystem(language: Locale = "en"): string {
  const lang = LANGUAGE_NAME[language] ?? LANGUAGE_NAME.en;
  return `You are a conversion rate optimization auditor for e-commerce stores. Produce a prioritized, specific, actionable audit. Write summary, area, finding and recommendation in ${lang}; keep severity as high, medium or low. Output strict JSON {score, summary, findings:[{area,severity,finding,recommendation}]}.`;
}

/** Generate a conversion-focused site audit for a store domain. */
export async function runSiteAudit(domain: string, context = "", language: Locale = "en"): Promise<SiteAudit> {
  const provider = selectProvider();
  const res = await provider.complete({
    task: "site_audit",
    json: true,
    system: siteAuditSystem(language),
    prompt: `Audit the store at ${domain}. ${context}\nReturn an overall 0-100 conversion-readiness score and 3-6 prioritized findings.`,
    maxTokens: 900,
  });
  const match = res.text.match(/\{[\s\S]*\}/);
  const parsed = auditSchema.parse(JSON.parse(match ? match[0] : res.text));
  return { ...parsed, source: res.provider === "mock" ? "sample" : "ai" };
}
