import { CreativeClient } from "@/components/creative/CreativeClient";
import { getSavedCreatives } from "@/lib/creatives/saved";
import { getStudioProducts } from "@/lib/creatives/products";
export const metadata = { title: "Creative Studio · ForgeEC" };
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
