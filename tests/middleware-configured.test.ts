import { test, before, after, beforeEach } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";

// Configured deployment. Env values are fake placeholders and global fetch is
// replaced with a stub of the Supabase auth endpoints, so no request leaves
// the process.
const ENV = ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY"] as const;
const BASE = "https://projref.supabase.invalid";
const COOKIE = "sb-projref-auth-token";
const saved: Record<string, string | undefined> = {};
const realFetch = globalThis.fetch;
let calls: { url: string; method: string; auth: string | null }[] = [];
let updateSession: (req: NextRequest) => Promise<Response>;

const user = { id: "00000000-0000-4000-8000-000000000001", aud: "authenticated", role: "authenticated", email: "owner@example.com" };

function jwt(expSeconds: number): string {
  const enc = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${enc({ alg: "HS256", typ: "JWT" })}.${enc({ sub: user.id, exp: expSeconds, aud: "authenticated", role: "authenticated" })}.sig`;
}

function session(accessToken: string, expiresAt: number, refreshToken = "refresh-old") {
  return { access_token: accessToken, refresh_token: refreshToken, token_type: "bearer", expires_in: 3600, expires_at: expiresAt, user };
}

function cookieHeader(s: object): string {
  return `${COOKIE}=base64-${Buffer.from(JSON.stringify(s)).toString("base64url")}`;
}

before(async () => {
  for (const k of ENV) saved[k] = process.env[k];
  process.env.NEXT_PUBLIC_SUPABASE_URL = BASE;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "placeholder-anon";
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const headers = new Headers(init?.headers ?? (input instanceof Request ? input.headers : undefined));
    calls.push({ url, method: (init?.method ?? "GET").toUpperCase(), auth: headers.get("authorization") });
    if (!url.startsWith(BASE)) throw new Error(`unexpected outbound request to ${url}`);
    const json = (body: object, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    if (url.startsWith(`${BASE}/auth/v1/user`)) return json(user);
    if (url.startsWith(`${BASE}/auth/v1/token`) && url.includes("grant_type=refresh_token")) {
      const now = Math.floor(Date.now() / 1000);
      return json(session(jwt(now + 3600), now + 3600, "refresh-new"));
    }
    return json({ message: "not found" }, 404);
  }) as typeof fetch;
  ({ updateSession } = await import("../lib/supabase/middleware"));
});

beforeEach(() => { calls = []; });

after(() => {
  globalThis.fetch = realFetch;
  for (const k of ENV) { if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k]; }
});

test("signed out request passes through with no network call and no cookies", async () => {
  const res = await updateSession(new NextRequest("http://localhost/dashboard"));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-middleware-next"), "1");
  assert.equal(res.headers.get("set-cookie"), null);
  assert.equal(calls.length, 0);
});

test("valid session is checked against the auth server, not just trusted from the cookie", async () => {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const token = jwt(exp);
  const req = new NextRequest("http://localhost/dashboard", { headers: { cookie: cookieHeader(session(token, exp)) } });
  const res = await updateSession(req);
  assert.equal(res.status, 200);
  const userCalls = calls.filter((c) => c.url.startsWith(`${BASE}/auth/v1/user`));
  assert.equal(userCalls.length, 1);
  assert.equal(userCalls[0].auth, `Bearer ${token}`);
  assert.equal(calls.some((c) => c.url.includes("grant_type=refresh_token")), false);
});

test("expired session is refreshed and the new tokens are set on the response", async () => {
  const past = Math.floor(Date.now() / 1000) - 60;
  const req = new NextRequest("http://localhost/campaigns", { headers: { cookie: cookieHeader(session(jwt(past), past)) } });
  const res = await updateSession(req);
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("x-middleware-next"), "1");
  assert.equal(calls.filter((c) => c.url.includes("grant_type=refresh_token")).length, 1);
  const setCookie = res.headers.get("set-cookie") ?? "";
  assert.ok(setCookie.includes(COOKIE), "refreshed session cookie is written");
  const written = (res as unknown as { cookies: { get(n: string): { value: string } | undefined } }).cookies.get(COOKIE);
  assert.ok(written, "cookie present on response");
  const decoded = JSON.parse(Buffer.from(written!.value.replace(/^base64-/, ""), "base64url").toString("utf8"));
  assert.equal(decoded.refresh_token, "refresh-new");
  // Downstream server components read the refreshed session from the forwarded request cookies.
  assert.ok((res.headers.get("x-middleware-override-headers") ?? "").includes("cookie"));
});

test("all auth traffic goes only to the configured Supabase host", async () => {
  const past = Math.floor(Date.now() / 1000) - 60;
  await updateSession(new NextRequest("http://localhost/settings", { headers: { cookie: cookieHeader(session(jwt(past), past)) } }));
  assert.ok(calls.length > 0);
  assert.ok(calls.every((c) => c.url.startsWith(BASE)));
});
