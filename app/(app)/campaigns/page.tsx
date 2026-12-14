import { pageMetadata } from "@/lib/i18n/meta";
import { CampaignsClient } from "@/components/campaigns/CampaignsClient";
import { getSavedCampaigns } from "@/lib/campaigns/list";
export const generateMetadata = () => pageMetadata("nav.campaigns");
export const dynamic = "force-dynamic";
export default async function CampaignsPage() {
  const saved = await getSavedCampaigns();
  return <CampaignsClient initial={saved.campaigns} loadFailed={saved.failed} />;
}
