import { pageMetadata } from "@/lib/i18n/meta";
import { BillingClient } from "@/components/billing/BillingClient";
import { ApiBrandingClient } from "@/components/settings/ApiBrandingClient";
import { getBillingState } from "@/lib/billing/usage";
import { getBranding } from "@/lib/settings/branding";
import { BillingUnavailable } from "@/components/settings/BillingUnavailable";
import { PasswordCard } from "@/components/settings/PasswordCard";
import { isSupabaseConfigured } from "@/lib/supabase/config";
export const generateMetadata = () => pageMetadata("nav.settings");
export default async function SettingsPage() {
  const [{ plan, usage, isReal, unavailable }, branding] = await Promise.all([getBillingState(), getBranding()]);
  return (
    <div className="space-y-8">
      {unavailable ? <BillingUnavailable /> : <BillingClient plan={plan} usage={usage} isReal={isReal} />}
      <ApiBrandingClient branding={branding} />
      {isSupabaseConfigured() && <PasswordCard />}
    </div>
  );
}
