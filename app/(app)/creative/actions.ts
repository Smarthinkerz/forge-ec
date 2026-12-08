"use server";
import { withAiBudget } from "@/lib/ai/budget";
import { generateCreative } from "@/lib/creative/generate";
import { getCreativeBrand } from "@/lib/creative/org-brand";
import { parseCreativeInput, isStoreId as isUuid } from "@/lib/validation/actions";
import { authorize, DENY_ROLE } from "@/lib/authz";
import { archiveCreative, creativesDb, insertCreative, parseSaveCreative, type SavedCreative } from "@/lib/creatives/saved";

/**
 * Generates one ad creative. Arguments are untrusted: channel and format must
 * be known values, text is clipped, and any caller supplied brand profile is
 * dropped. The brand comes from the signed in org's saved branding on the
 * server (the sample brand in demo mode).
 */
export async function generateCreativeAction(input: unknown) {
  const parsed = parseCreativeInput(input);
  if (!parsed.ok) throw new Error(parsed.error);
  const i = parsed.input;
  const brand = await getCreativeBrand();
  return withAiBudget(() => generateCreative({
    brand,
    productTitle: i.productTitle,
    productDescription: i.productDescription,
    price: i.price || undefined,
    channel: i.channel,
    format: i.format,
    language: i.language,
  }));
}

export type SaveCreativeResult =
  | { ok: true; creative: SavedCreative }
  | { ok: false; code: "invalid" | "demo" | "signed_out" | "role" | "db" };

/**
 * Saves a generated creative as a draft for the signed in org. Needs
 * creative.edit. Input is untrusted: the headline and body are clipped text,
 * the format is a known value and an image URL must be https. In demo mode
 * nothing is stored.
 */
export async function saveCreativeAction(input: unknown): Promise<SaveCreativeResult> {
  const parsed = parseSaveCreative(input);
  if (!parsed.ok) return { ok: false, code: "invalid" };
  const authz = await authorize("creative.edit");
  if (!authz.allowed) return { ok: false, code: authz.reason === DENY_ROLE ? "role" : "signed_out" };
  if (authz.mode === "demo") return { ok: false, code: "demo" };
  try {
    return { ok: true, creative: await insertCreative(await creativesDb(), authz.org.orgId, parsed.input) };
  } catch {
    return { ok: false, code: "db" };
  }
}

export type ArchiveCreativeResult =
  | { ok: true }
  | { ok: false; code: "invalid" | "demo" | "signed_out" | "role" | "not_found" | "db" };

/**
 * Archives a saved creative so it leaves the studio list. Needs creative.edit
 * and only touches the signed in org's rows. In demo mode nothing is stored.
 */
export async function archiveCreativeAction(idIn: unknown): Promise<ArchiveCreativeResult> {
  if (!isUuid(idIn)) return { ok: false, code: "invalid" };
  const authz = await authorize("creative.edit");
  if (!authz.allowed) return { ok: false, code: authz.reason === DENY_ROLE ? "role" : "signed_out" };
  if (authz.mode === "demo") return { ok: false, code: "demo" };
  try {
    return (await archiveCreative(await creativesDb(), authz.org.orgId, idIn)) ? { ok: true } : { ok: false, code: "not_found" };
  } catch {
    return { ok: false, code: "db" };
  }
}
