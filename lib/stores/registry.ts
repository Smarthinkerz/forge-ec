// Resolves an adapter for a platform. Uses the real adapter ONLY when its
// credentials are present and it's implemented; otherwise the sandbox adapter,
// so the full journey always works.
import type { Platform, StoreAdapter, StoreCredentials } from "@/lib/stores/types";
import { MockStoreAdapter } from "@/lib/stores/mock";
import { ShopifyAdapter, WooCommerceAdapter, BigCommerceAdapter, MagentoAdapter } from "@/lib/stores/real";

const REAL: Record<Platform, () => StoreAdapter> = {
  shopify: () => new ShopifyAdapter(),
  woocommerce: () => new WooCommerceAdapter(),
  bigcommerce: () => new BigCommerceAdapter(),
  magento: () => new MagentoAdapter(),
  custom: () => new MockStoreAdapter("custom"),
};

export function getAdapter(platform: Platform, creds: StoreCredentials = {}): StoreAdapter {
  const real = REAL[platform]?.();
  if (real && real.isConfigured(creds)) return real; // live path when creds present
  return new MockStoreAdapter(platform);             // sandbox path otherwise
}

export { PLATFORMS, CREDENTIAL_FIELDS } from "@/lib/stores/fields";
export type { CredentialField } from "@/lib/stores/fields";
