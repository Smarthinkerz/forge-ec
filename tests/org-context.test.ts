import { test } from "node:test";
import assert from "node:assert/strict";
import { AuthApiError, AuthRetryableFetchError, AuthSessionMissingError } from "@supabase/supabase-js";
import { readMembership, readUser, SessionUnavailableError } from "../lib/auth";

// The session and membership reads behind every signed in page. An outage must
// not look like "signed out" or "no organization". In memory fakes, no network.
const auth = (user: { id: string; email?: string } | null, error: unknown = null) => ({
  getUser: async () => ({ data: { user }, error }),
});

function db(reply: { data: unknown; error: unknown }) {
  const calls: unknown[][] = [];
  const q: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "limit"]) q[m] = (...a: unknown[]) => { calls.push([m, ...a]); return q; };
  q.maybeSingle = async () => reply;
  return { calls, from: (table: string) => { calls.push(["from", table]); return q; } };
}

test("a signed in user is returned", async () => {
  assert.deepEqual(await readUser(auth({ id: "u1", email: "a@example.com" })), { id: "u1", email: "a@example.com" });
});

test("no session or a rejected session means signed out", async () => {
  assert.equal(await readUser(auth(null)), null);
  assert.equal(await readUser(auth(null, new AuthSessionMissingError())), null);
  assert.equal(await readUser(auth(null, new AuthApiError("bad jwt", 403, "bad_jwt"))), null);
});

test("an auth outage throws instead of signing the user out", async () => {
  for (const e of [new AuthRetryableFetchError("fetch failed", 0), new AuthApiError("boom", 500, "unexpected_failure"), new AuthApiError("slow down", 429, "over_request_rate_limit")]) {
    await assert.rejects(readUser(auth(null, e)), SessionUnavailableError);
  }
});

test("the membership read maps the org and always picks the first joined one", async () => {
  const d = db({ data: { role: "editor", org_id: "o1", organizations: { name: "Acme" } }, error: null });
  assert.deepEqual(await readMembership(d, "u1"), { orgId: "o1", orgName: "Acme", role: "editor" });
  assert.deepEqual(d.calls.filter((c) => c[0] === "eq"), [["eq", "user_id", "u1"]]);
  assert.deepEqual(d.calls.filter((c) => c[0] === "order").map((c) => c[1]), ["created_at", "org_id"]);
});

test("no membership is null, a database error throws without its details", async () => {
  assert.equal(await readMembership(db({ data: null, error: null }), "u1"), null);
  await assert.rejects(readMembership(db({ data: null, error: { message: "relation secret" } }), "u1"),
    (e: Error) => e instanceof SessionUnavailableError && !e.message.includes("secret"));
});
