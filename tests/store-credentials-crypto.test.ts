import { test, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { encryptJSON, decryptJSON, credentialsEncryptionAvailable } from "../lib/stores/crypto";

const KEY_VAR = "CREDENTIALS_ENCRYPTION_KEY";
let saved: string | undefined;
beforeEach(() => { saved = process.env[KEY_VAR]; process.env[KEY_VAR] = "unit test passphrase"; });
afterEach(() => { if (saved === undefined) delete process.env[KEY_VAR]; else process.env[KEY_VAR] = saved; });

const creds = { apiKey: "ck_test", apiSecret: "cs_test", shop: "example.myshopify.com" };

test("round trips a credential object and uses a fresh IV each time", () => {
  const a = encryptJSON(creds)!;
  const b = encryptJSON(creds)!;
  assert.deepEqual(decryptJSON(a), creds);
  assert.notEqual(a, b);
  assert.doesNotMatch(a, /cs_test/);
  const blob = JSON.parse(a);
  assert.equal(blob.v, 1);
  assert.equal(Buffer.from(blob.iv, "base64").length, 12);
  assert.equal(Buffer.from(blob.tag, "base64").length, 16);
});

test("without a key nothing is encrypted or decrypted", () => {
  const blob = encryptJSON(creds)!;
  process.env[KEY_VAR] = "   ";
  assert.equal(credentialsEncryptionAvailable(), false);
  assert.equal(encryptJSON(creds), null);
  assert.equal(decryptJSON(blob), null);
});

test("a different key cannot decrypt", () => {
  const blob = encryptJSON(creds)!;
  process.env[KEY_VAR] = "another passphrase";
  assert.equal(decryptJSON(blob), null);
});

test("tampered ciphertext or tag is rejected", () => {
  const blob = JSON.parse(encryptJSON(creds)!);
  const data = Buffer.from(blob.data, "base64"); data[0] ^= 1;
  assert.equal(decryptJSON(JSON.stringify({ ...blob, data: data.toString("base64") })), null);
  const tag = Buffer.from(blob.tag, "base64"); tag[0] ^= 1;
  assert.equal(decryptJSON(JSON.stringify({ ...blob, tag: tag.toString("base64") })), null);
});

test("a truncated auth tag is rejected even when it is a valid prefix", () => {
  const blob = JSON.parse(encryptJSON(creds)!);
  const short = Buffer.from(blob.tag, "base64").subarray(0, 4).toString("base64");
  assert.equal(decryptJSON(JSON.stringify({ ...blob, tag: short })), null);
});

test("blobs with a wrong version, wrong IV size or bad shape are rejected", () => {
  const blob = JSON.parse(encryptJSON(creds)!);
  assert.equal(decryptJSON(JSON.stringify({ ...blob, v: 2 })), null);
  assert.equal(decryptJSON(JSON.stringify({ ...blob, v: undefined })), null);
  assert.equal(decryptJSON(JSON.stringify({ ...blob, iv: crypto.randomBytes(16).toString("base64") })), null);
  assert.equal(decryptJSON(JSON.stringify({ ...blob, data: 5 })), null);
  assert.equal(decryptJSON("not json"), null);
  assert.equal(decryptJSON("null"), null);
  assert.equal(decryptJSON(""), null);
  assert.equal(decryptJSON(undefined), null);
});
