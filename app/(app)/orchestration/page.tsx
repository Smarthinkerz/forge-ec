import { pageMetadata } from "@/lib/i18n/meta";
import { OrchestrationClient } from "@/components/funnel/OrchestrationClient";
export const generateMetadata = () => pageMetadata("nav.orchestration");
export default function OrchestrationPage() {
  return <OrchestrationClient />;
}
