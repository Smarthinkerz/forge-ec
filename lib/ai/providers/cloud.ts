// Real providers via fetch (no SDK). Activate only when their key is set.
import type { AIProvider, CompletionRequest, CompletionResponse } from "@/lib/ai/types";

const DEFAULT_TIMEOUT_MS = 60_000;
const MAX_ERROR_DETAIL = 200;

/** Request timeout for provider calls. AI_TIMEOUT_MS overrides the 60 second default. */
export function aiTimeoutMs(): number {
  const n = Number(process.env.AI_TIMEOUT_MS);
  return Number.isFinite(n) && n > 0 ? Math.min(n, 300_000) : DEFAULT_TIMEOUT_MS;
}

/** The fields read from OpenAI, Anthropic and Gemini responses. */
interface ProviderJson {
  choices?: { message?: { content?: string } }[];
  content?: { text?: string }[];
  candidates?: { content?: { parts?: { text?: string }[] } }[];
}

/** POST JSON to a provider with a timeout; throws a short, bounded error on failure. */
async function postJson(provider: string, url: string, headers: Record<string, string>, body: unknown): Promise<ProviderJson | null> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(aiTimeoutMs()),
    });
  } catch (e) {
    const name = (e as { name?: string })?.name;
    if (name === "TimeoutError" || name === "AbortError") throw new Error(`${provider} request timed out`);
    throw new Error(`${provider} request failed`);
  }
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, MAX_ERROR_DETAIL);
    throw new Error(`${provider} ${res.status}${detail ? `: ${detail}` : ""}`);
  }
  try {
    return (await res.json()) as ProviderJson | null;
  } catch {
    throw new Error(`${provider} returned an invalid response`);
  }
}

export class OpenAIProvider implements AIProvider {
  name = "openai";
  private key = process.env.OPENAI_API_KEY;
  private model = process.env.OPENAI_MODEL ?? "gpt-4.1";
  isConfigured() { return Boolean(this.key); }
  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const d = await postJson("OpenAI", "https://api.openai.com/v1/chat/completions", { Authorization: `Bearer ${this.key}` }, {
      model: this.model, temperature: req.temperature ?? 0.7, max_tokens: req.maxTokens ?? 1500,
      ...(req.json ? { response_format: { type: "json_object" } } : {}),
      messages: [{ role: "system", content: req.system }, { role: "user", content: req.prompt }],
    });
    return { text: d?.choices?.[0]?.message?.content ?? "", provider: this.name, model: this.model };
  }
}

export class AnthropicProvider implements AIProvider {
  name = "anthropic";
  private key = process.env.ANTHROPIC_API_KEY;
  private model = process.env.ANTHROPIC_MODEL ?? "claude-opus-4-8";
  isConfigured() { return Boolean(this.key); }
  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    const d = await postJson("Anthropic", "https://api.anthropic.com/v1/messages", { "x-api-key": this.key!, "anthropic-version": "2023-06-01" }, {
      model: this.model, max_tokens: req.maxTokens ?? 1500, temperature: req.temperature ?? 0.7,
      system: req.system + (req.json ? "\n\nRespond with valid JSON only." : ""),
      messages: [{ role: "user", content: req.prompt }],
    });
    return { text: d?.content?.[0]?.text ?? "", provider: this.name, model: this.model };
  }
}

export class GeminiProvider implements AIProvider {
  name = "gemini";
  private key = process.env.GOOGLE_GEMINI_API_KEY;
  private model = process.env.GEMINI_MODEL ?? "gemini-2.5-pro";
  isConfigured() { return Boolean(this.key); }
  async complete(req: CompletionRequest): Promise<CompletionResponse> {
    // The key goes in a header, never in the URL, so it cannot leak through URL logs.
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:generateContent`;
    const d = await postJson("Gemini", url, { "x-goog-api-key": this.key! }, {
      systemInstruction: { parts: [{ text: req.system }] },
      contents: [{ role: "user", parts: [{ text: req.prompt }] }],
      generationConfig: { temperature: req.temperature ?? 0.7, maxOutputTokens: req.maxTokens ?? 1500, ...(req.json ? { responseMimeType: "application/json" } : {}) },
    });
    const parts = d?.candidates?.[0]?.content?.parts;
    const text = Array.isArray(parts) ? parts.map((p) => p?.text ?? "").join("") : "";
    return { text, provider: this.name, model: this.model };
  }
}
