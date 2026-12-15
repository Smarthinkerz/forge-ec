# Connecting a real store

The Stores page connects live to your e-commerce platform and pulls your real
catalog. Pick your platform, paste the credentials below, and click **Connect**.
Use **Use sample data** any time to run the demo flow instead.

Credentials are encrypted at rest with AES-256-GCM. Set
`CREDENTIALS_ENCRYPTION_KEY` (e.g. `openssl rand -base64 32`) in your environment
to enable saving them for one-click re-sync. Without it, connecting still works,
but you'll re-enter credentials each time.

## Shopify
- **Store domain** — `your-store.myshopify.com`
- **Admin API access token** — `shpat_...`
- Get it: Shopify admin -> Settings -> Apps and sales channels -> Develop apps ->
  create an app -> Admin API access scopes -> enable `read_products` -> Install ->
  reveal the Admin API access token.
- API used: Admin GraphQL `https://{shop}/admin/api/2024-10/graphql.json`.

## WooCommerce
- **Site URL** — `https://yourstore.com`
- **Consumer key** — `ck_...`  /  **Consumer secret** — `cs_...`
- Get it: WooCommerce -> Settings -> Advanced -> REST API -> Add key ->
  permissions: Read. Requires HTTPS.
- API used: REST v3 `GET /wp-json/wc/v3/products`.

## BigCommerce
- **Store hash** — the `abc123` in `store-abc123.mybigcommerce.com`
- **API access token**
- Get it: Settings -> API -> Store-level API accounts -> create -> scope
  Products = read-only. Copy the Access Token.
- API used: `GET /stores/{hash}/v3/catalog/products`.

## Magento 2
- **Base URL** — `https://yourstore.com`
- **Integration access token** — Bearer token
- Get it: Admin -> System -> Integrations -> Add -> activate -> copy the Access
  Token.
- API used: `GET /rest/V1/products`.

## Notes
- Only **read** scope is needed — ForgeEC pulls your catalog; it never writes to
  your store.
- The registry (`lib/stores/registry.ts`) automatically uses the live adapter
  once required credentials are present, and falls back to the sandbox otherwise.
- A sync reads products that shoppers can see (active, published or enabled),
  page by page, up to 1,000 products. Drafts, archived and hidden products are
  left out. If any page fails, the saved catalog stays as it was.
- Re-sync re-pulls the catalog using the saved (encrypted) credentials.
- One-time DB step: run `supabase/migrations/0001_store_credentials.sql` so the
  `stores` table has the `credentials_enc` and `last_synced_at` columns.

# What is live today and what is sandbox

This list matches the code. When an adapter is marked sandbox, ForgeEC uses
simulated data for it even if credentials are present, and the screen labels it
sandbox, sample or mock.

| Area | Provider | Status |
| --- | --- | --- |
| Stores | Shopify, WooCommerce, BigCommerce, Magento 2 | Live (read only catalog pull, see above) |
| AI copy | OpenAI, Anthropic, Gemini | Live when the provider key is set; mock otherwise |
| Ad channels | Google Ads, Meta, TikTok, Pinterest, Amazon | Sandbox only. Campaign launch and results are simulated |
| Email and SMS | Klaviyo, Mailchimp, Twilio | Sandbox only. Audience sizes and flow results are simulated |
| Creative images | Replicate, OpenAI Images | Sandbox only. Creatives render as SVG banners |
| Web analytics | GA4 | Sandbox only. Sample sessions and engagement |
| Billing | Stripe, Tap | Not implemented. Paid checkout does not work yet |

## Ad channels (sandbox)
`lib/channels/real.ts` holds one class per channel with the credentials each
platform needs. `createCampaign` and `getResults` are not implemented yet, and
the server actions never pass channel credentials, so the registry always uses
the sandbox adapter (`lib/channels/mock.ts`). Going live needs a developer
account per platform (Meta and Google also need app review), an OAuth connect
flow that stores the tokens encrypted like store credentials, and the two
methods implemented.

## Email and SMS (sandbox)
`lib/messaging/real.ts` holds Klaviyo, Mailchimp and Twilio classes.
`getAudienceSize` is not implemented, so flow simulations use the sandbox
audience. Nothing is ever sent to customers.

## Creative images (sandbox)
`lib/creative/providers/image.ts` defines Replicate (`REPLICATE_API_TOKEN`)
and OpenAI Images (`OPENAI_API_KEY` plus `ENABLE_OPENAI_IMAGES=1`). Their
`generate` calls are not implemented; when one is configured the creative falls
back to the SVG banner.

## GA4 (sandbox)
`lib/analytics-engine/ga4.ts` reads `GA4_PROPERTY_ID` and
`GA4_CREDENTIALS_JSON`. The Data API call is not implemented, so the analytics
page shows the sample summary, labeled mock, and logs a warning.

## Billing (not implemented)
`lib/billing/providers/index.ts` selects Stripe (`STRIPE_SECRET_KEY`) or Tap
(`TAP_SECRET_KEY`). Neither creates a real checkout yet; with no provider key
the checkout is simulated. Do not advertise paid upgrades as live until this is
built and tested.
