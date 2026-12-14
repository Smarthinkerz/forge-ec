import { pageMetadata } from "@/lib/i18n/meta";
import { AgentsClient } from "@/components/agents/AgentsClient";
export const generateMetadata = () => pageMetadata("nav.agents");
export default function AgentsPage() {
  return <AgentsClient />;
}
