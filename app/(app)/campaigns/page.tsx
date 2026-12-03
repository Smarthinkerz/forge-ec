import { CampaignsClient } from "@/components/campaigns/CampaignsClient";
import { getSavedCampaigns } from "@/lib/campaigns/list";
export const metadata = { title: "Campaigns · ForgeEC" };
export const dynamic = "force-dynamic";
export default async function CampaignsPage() {
  const saved = await getSavedCampaigns();
  return <CampaignsClient initial={saved.campaigns} loadFailed={saved.failed} />;
}
