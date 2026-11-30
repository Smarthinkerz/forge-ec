import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// Guards the security floor of the dependency tree. Reads the lockfile only.
const lock = JSON.parse(readFileSync(join(process.cwd(), "package-lock.json"), "utf8")) as {
  packages: Record<string, { version?: string }>;
};

function parse(v: string): number[] {
  return v.split("-")[0].split(".").map((n) => Number(n));
}

function atLeast(v: string, min: string): boolean {
  const a = parse(v);
  const b = parse(min);
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return true;
}

function installed(name: string): Array<[string, string]> {
  return Object.entries(lock.packages)
    .filter(([path]) => path === `node_modules/${name}` || path.endsWith(`/node_modules/${name}`))
    .map(([path, meta]) => [path, meta.version ?? "0.0.0"]);
}

const floors: Record<string, string> = {
  next: "15.5.29",
  postcss: "8.5.23",
  nanoid: "3.3.18",
  "source-map-js": "1.2.2",
  zod: "4.6.6",
};

for (const [name, min] of Object.entries(floors)) {
  test(`every installed ${name} is at least ${min}`, () => {
    const copies = installed(name);
    assert.ok(copies.length > 0, `${name} not found in package-lock.json`);
    for (const [path, version] of copies) {
      assert.ok(atLeast(version, min), `${path} is ${version}, below ${min}`);
    }
  });
}
