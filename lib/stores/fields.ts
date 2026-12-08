// lib/stores/fields.ts
// Platform list and connect form fields. Kept free of server code so client
// components can import it without pulling the live adapters into the bundle.
import type { Platform } from "@/lib/stores/types";

export const PLATFORMS: { id: Platform; label: string }[] = [
  { id: "shopify", label: "Shopify" },
  { id: "woocommerce", label: "WooCommerce" },
  { id: "bigcommerce", label: "BigCommerce" },
  { id: "magento", label: "Magento" },
  { id: "custom", label: "Custom store" },
];

/**
 * Display name for a platform: the translated "platform.<id>" key when there
 * is one (Custom store), otherwise the product name, otherwise the raw id.
 */
export function platformLabel(translate: (key: string) => string, id: string): string {
  const key = `platform.${id}`;
  const v = translate(key);
  if (v !== key) return v;
  return PLATFORMS.find((p) => p.id === id)?.label ?? id;
}

/** Per-platform credential fields rendered by the Stores connect form.
 *  Labels are kept in English (standard API terminology). `secret` masks input. */
export interface CredentialField { key: string; label: string; placeholder: string; secret?: boolean }

export const CREDENTIAL_FIELDS: Record<Platform, CredentialField[]> = {
  shopify: [
    { key: "shop", label: "Store domain", placeholder: "your-store.myshopify.com" },
    { key: "accessToken", label: "Admin API access token", placeholder: "shpat_…", secret: true },
  ],
  woocommerce: [
    { key: "siteUrl", label: "Site URL", placeholder: "https://yourstore.com" },
    { key: "consumerKey", label: "Consumer key", placeholder: "ck_…", secret: true },
    { key: "consumerSecret", label: "Consumer secret", placeholder: "cs_…", secret: true },
  ],
  bigcommerce: [
    { key: "storeHash", label: "Store hash", placeholder: "abc123" },
    { key: "accessToken", label: "API access token", placeholder: "API token", secret: true },
  ],
  magento: [
    { key: "baseUrl", label: "Base URL", placeholder: "https://yourstore.com" },
    { key: "accessToken", label: "Integration access token", placeholder: "Bearer token", secret: true },
  ],
  custom: [],
};
