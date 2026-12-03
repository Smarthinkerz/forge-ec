import { CreativeClient } from "@/components/creative/CreativeClient";
import { getSavedCreatives } from "@/lib/creatives/saved";
export const metadata = { title: "Creative Studio · ForgeEC" };
export const dynamic = "force-dynamic";
export default async function CreativePage() {
  const saved = await getSavedCreatives();
  return <CreativeClient initialSaved={saved.creatives} loadFailed={saved.failed} canSave={saved.enabled} />;
}
