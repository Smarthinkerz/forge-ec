import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { GET } from "../app/auth/callback/route";

// Without accounts configured the callback has nothing to exchange, which is
// enough to check where it sends the visitor. No network.
async function target(url: string): Promise<string> {
  try { await GET(new NextRequest(url)); } catch (e) {
    const [kind, , path, status] = String((e as { digest?: string }).digest).split(";");
    assert.equal(kind, "NEXT_REDIRECT");
    assert.equal(status, "307");
    return path;
  }
  throw new Error("expected a redirect");
}

test("the callback redirects by path, never to the container's own address", async () => {
  assert.equal(await target("https://0.0.0.0:3000/auth/callback"), "/login?confirm=failed");
  assert.equal(await target("https://0.0.0.0:3000/auth/callback?flow=recovery&code=x"), "/forgot-password?expired=1");
});
