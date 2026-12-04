import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { OpenAIProvider, AnthropicProvider, GeminiProvider, aiTimeoutMs } from "../lib/ai/providers/cloud";

// Every test replaces fetch, so no request ever reaches a real provider.
const VARS = ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_GEMINI_API_KEY", "GEMINI_MODEL", "AI_TIMEOUT_MS"];
const realFetch = globalThis.fetch;
let saved: Record<string, string | undefined> = {};
interface Call { url: string; init: RequestInit }
let calls: Call[] = [];

function mockFetch(handler: (url: string, init: RequestInit) => Promise<Response> | Response) {
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({ url, init: init ?? {} });
    return handler(url, init ?? {});
  }) as typeof fetch;
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const req = { system: "sys", prompt: "hello", task: "generic" as const };

beforeEach(() => {
  saved = Object.fromEntries(VARS.map((k) => [k, process.env[k]]));
  for (const k of VARS) delete process.env[k];
  process.env.OPENAI_API_KEY = "test-openai";
  process.env.ANTHROPIC_API_KEY = "test-anthropic";
  process.env.GOOGLE_GEMINI_API_KEY = "test-gemini";
  calls = [];
});
afterEach(() => {
  globalThis.fetch = realFetch;
  for (const k of VARS) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

test("providers report unconfigured without a key", () => {
  for (const k of ["OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GOOGLE_GEMINI_API_KEY"]) delete process.env[k];
  assert.equal(new OpenAIProvider().isConfigured(), false);
  assert.equal(new AnthropicProvider().isConfigured(), false);
  assert.equal(new GeminiProvider().isConfigured(), false);
});

test("OpenAI parses the reply and sends a timeout signal", async () => {
  mockFetch(() => json({ choices: [{ message: { content: "hi" } }] }));
  const r = await new OpenAIProvider().complete({ ...req, json: true });
  assert.equal(r.text, "hi");
  assert.equal(r.provider, "openai");
  assert.ok(calls[0].init.signal instanceof AbortSignal);
  const body = JSON.parse(String(calls[0].init.body));
  assert.deepEqual(body.response_format, { type: "json_object" });
});

test("Anthropic parses the reply", async () => {
  mockFetch(() => json({ content: [{ text: "hey" }] }));
  const r = await new AnthropicProvider().complete(req);
  assert.equal(r.text, "hey");
  assert.equal((calls[0].init.headers as Record<string, string>)["x-api-key"], "test-anthropic");
});

test("Gemini sends the key in a header, never in the URL", async () => {
  mockFetch(() => json({ candidates: [{ content: { parts: [{ text: "a" }, { text: "b" }] } }] }));
  const r = await new GeminiProvider().complete(req);
  assert.equal(r.text, "ab");
  assert.doesNotMatch(calls[0].url, /key=|test-gemini/);
  assert.equal((calls[0].init.headers as Record<string, string>)["x-goog-api-key"], "test-gemini");
});

test("Gemini model names are encoded into the path", async () => {
  process.env.GEMINI_MODEL = "a/b?c";
  mockFetch(() => json({ candidates: [] }));
  await new GeminiProvider().complete(req);
  assert.match(calls[0].url, /models\/a%2Fb%3Fc:generateContent$/);
});

test("non 200 errors carry the status and a bounded detail", async () => {
  mockFetch(() => new Response("x".repeat(5000), { status: 500 }));
  await assert.rejects(new OpenAIProvider().complete(req), (e: Error) => {
    assert.match(e.message, /^OpenAI 500: x+$/);
    assert.ok(e.message.length < 260);
    return true;
  });
});

test("malformed JSON becomes a clear error", async () => {
  mockFetch(() => new Response("not json", { status: 200 }));
  await assert.rejects(new AnthropicProvider().complete(req), /Anthropic returned an invalid response/);
});

test("unexpected shapes yield empty text instead of crashing", async () => {
  mockFetch(() => json(null));
  assert.equal((await new OpenAIProvider().complete(req)).text, "");
  mockFetch(() => json({ candidates: [{ content: { parts: "nope" } }] }));
  assert.equal((await new GeminiProvider().complete(req)).text, "");
});

test("a hung provider times out", async () => {
  process.env.AI_TIMEOUT_MS = "30";
  mockFetch((_url, init) => new Promise<Response>((_resolve, reject) => {
    init.signal?.addEventListener("abort", () => reject(init.signal!.reason));
  }));
  // AbortSignal.timeout uses an unref'd timer; keep the event loop alive while waiting.
  const keepAlive = setTimeout(() => {}, 5000);
  try {
    await assert.rejects(new GeminiProvider().complete(req), /Gemini request timed out/);
  } finally {
    clearTimeout(keepAlive);
  }
});

test("network failures do not leak the request URL", async () => {
  mockFetch(() => { throw new TypeError("fetch failed https://example.invalid/?key=secret"); });
  await assert.rejects(new OpenAIProvider().complete(req), (e: Error) => {
    assert.equal(e.message, "OpenAI request failed");
    return true;
  });
});

test("timeout setting falls back to the default and is capped", () => {
  assert.equal(aiTimeoutMs(), 60_000);
  process.env.AI_TIMEOUT_MS = "abc";
  assert.equal(aiTimeoutMs(), 60_000);
  process.env.AI_TIMEOUT_MS = "-5";
  assert.equal(aiTimeoutMs(), 60_000);
  process.env.AI_TIMEOUT_MS = "999999";
  assert.equal(aiTimeoutMs(), 300_000);
  process.env.AI_TIMEOUT_MS = "1500";
  assert.equal(aiTimeoutMs(), 1500);
});
