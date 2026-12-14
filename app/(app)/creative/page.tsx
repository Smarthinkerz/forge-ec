import { pageMetadata } from "@/lib/i18n/meta";
import { CreativeClient } from "@/components/creative/CreativeClient";
import { getSavedCreatives } from "@/lib/creatives/saved";
import { getStudioProducts } from "@/lib/creatives/products";
export const generateMetadata = () => pageMetadata("meta.creative");
export const dynamic = "force-dynamic";
export default async function CreativePage() {
  const [saved, catalog] = await Promise.all([getSavedCreatives(), getStudioProducts()]);
  return (
    <CreativeClient
      initialSaved={saved.creatives} loadFailed={saved.failed} canSave={saved.enabled}
      products={catalog.products} sampleProducts={catalog.sample} productsFailed={catalog.failed}
    />
  );
}
