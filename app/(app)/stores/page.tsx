import { pageMetadata } from "@/lib/i18n/meta";
import { StoresClient } from "@/components/stores/StoresClient";
export const generateMetadata = () => pageMetadata("nav.stores");
export default function StoresPage() {
  return <StoresClient />;
}
