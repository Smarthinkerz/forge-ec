import { test } from "node:test";
import assert from "node:assert/strict";
import { decide, DENY_ROLE, DENY_SIGNED_OUT } from "../lib/authz";
import { can } from "../lib/rbac";
import type { OrgContext } from "../lib/auth";

const org = (role: OrgContext["role"]): OrgContext => ({ orgId: "o1", orgName: "Acme", role });

test("demo mode (no database) always allows a sandbox run", () => {
  assert.deepEqual(decide(false, null, "settings.manage"), { allowed: true, mode: "demo" });
});

test("signed out callers are denied unless the action allows the demo", () => {
  assert.deepEqual(decide(true, null, "store.connect"), { allowed: false, reason: DENY_SIGNED_OUT });
  assert.deepEqual(decide(true, null, "campaign.launch", { allowSignedOutDemo: true }), { allowed: true, mode: "demo" });
});

test("members need the role the permission requires", () => {
  assert.deepEqual(decide(true, org("viewer"), "settings.manage"), { allowed: false, reason: DENY_ROLE });
  assert.deepEqual(decide(true, org("editor"), "store.connect"), { allowed: false, reason: DENY_ROLE });
  const ok = decide(true, org("admin"), "settings.manage");
  assert.equal(ok.allowed, true);
  assert.equal(ok.allowed && ok.mode, "member");
});

test("a signed in member without permission is never treated as demo", () => {
  // allowSignedOutDemo only applies to signed out callers
  assert.equal(decide(true, org("viewer"), "campaign.launch", { allowSignedOutDemo: true }).allowed, false);
});

test("settings.manage is admin and above", () => {
  assert.equal(can("admin", "settings.manage"), true);
  assert.equal(can("owner", "settings.manage"), true);
  assert.equal(can("editor", "settings.manage"), false);
});
