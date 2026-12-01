// Bounded JSON body reader for public API routes. Rejects oversized bodies
// before parsing: first by the declared Content-Length, then by counting the
// bytes actually streamed (a client can omit or understate the header).
import { NextResponse } from "next/server";

/** 64 KB is far above any legitimate event or product payload. */
export const DEFAULT_MAX_BODY_BYTES = 64 * 1024;

export type JsonBodyResult = { ok: true; body: unknown } | { ok: false; response: NextResponse };

const tooLarge = (max: number) =>
  ({ ok: false, response: NextResponse.json({ error: "payload too large", max_bytes: max }, { status: 413 }) }) as const;
const invalid = () => ({ ok: false, response: NextResponse.json({ error: "invalid json" }, { status: 400 }) }) as const;

export async function readJsonBody(req: Request, maxBytes = DEFAULT_MAX_BODY_BYTES): Promise<JsonBodyResult> {
  const declared = req.headers.get("content-length");
  if (declared !== null) {
    const n = Number(declared);
    if (Number.isFinite(n) && n > maxBytes) return tooLarge(maxBytes);
  }
  if (!req.body) return invalid();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return tooLarge(maxBytes);
    }
    chunks.push(value);
  }
  const buf = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.byteLength; }
  try {
    return { ok: true, body: JSON.parse(new TextDecoder().decode(buf)) };
  } catch {
    return invalid();
  }
}
