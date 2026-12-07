// lib/ai/providers/mock.ts
// Keyless provider so the full product journey runs with no AI credentials.
// Returns structured JSON shaped like the real providers for each task.
//
// Its output is a placeholder, not an analysis: callers mark it as a sample
// (provider name "mock"), and the text never invents facts about a store or a
// product (no "best selling", no scores presented as measured, no audiences
// "inferred" from data it never saw).

import type { AIProvider, CompletionRequest, CompletionResponse } from "@/lib/ai/types";

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}
const pick = <T,>(a: T[], s: number) => a[s % a.length];

export class MockAIProvider implements AIProvider {
  name = "mock";
  isConfigured() { return true; }

  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const seed = hash(req.prompt + req.task);
    await new Promise((r) => setTimeout(r, 250 + (seed % 350)));
    const body =
      req.task === "site_audit" ? this.audit(seed)
      : req.task === "product_optimization" ? this.optimize(seed, req.prompt)
      : req.task === "campaign_draft" ? this.campaign(seed)
      : { text: "ok" };
    return { text: JSON.stringify(body), provider: this.name, model: "mock-forge-1" };
  }

  private audit(seed: number) {
    const areas = ["Conversion rate", "Page speed", "Product imagery", "Checkout flow", "Mobile UX", "Trust signals", "SEO metadata"];
    const sev = ["high", "medium", "low"] as const;
    const findings = [0, 1, 2, 3].map((i) => ({
      area: pick(areas, seed + i),
      severity: pick([...sev], seed + i),
      finding: "Sample finding. Your store was not analyzed.",
      recommendation: "Add an AI provider key to get findings for your own store.",
    }));
    // The score is a placeholder for layout only; the UI hides it for samples.
    return { score: 58 + (seed % 30), summary: "Sample audit. Your store was not analyzed.", findings };
  }

  private optimize(seed: number, prompt: string) {
    const base = (prompt.match(/TITLE:\s*(.+)/)?.[1] ?? "Product").trim().slice(0, 60);
    // Keeps the merchant's own title: a sample must not add claims such as
    // "best selling" or "limited edition" that nobody checked.
    void seed;
    return {
      title: base,
      description: `Sample copy for ${base}. Add an AI provider key to rewrite it for this channel.`,
      bullets: ["Lead with the main benefit", "Name what sets it apart", "Match the tone of the channel", "End with a clear call to action"],
    };
  }

  private campaign(seed: number) {
    return {
      name: pick(["Prospecting: Core Audience", "Retargeting: Warm", "Lookalike Expansion"], seed),
      objective: "conversions",
      budgetDaily: 50 + (seed % 150),
      audience: "Sample audience. Add an AI provider key to draft one from your brief.",
      rationale: "Sample draft. Your data was not analyzed.",
    };
  }
}
