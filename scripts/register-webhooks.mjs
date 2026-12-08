// Run once: node --env-file=.env.local scripts/register-webhooks.mjs
// Registers Shopify webhooks programmatically. Safe to re-run — Shopify returns a
// userError ("already exists") for topics already registered, which this script
// just prints and moves past.
//
// --env-file loads .env.local without needing the `dotenv` package installed —
// it's a built-in Node.js flag (Node 20.6+).

const STORE_DOMAIN = process.env.SHOPIFY_STORE_DOMAIN;
const ACCESS_TOKEN = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? 'https://www.flowhealth.ch';

// Each topic points at the route that handles it — see TRACKING_PLAN.md §4/§8.
const TOPICS = [
  { topic: 'SUBSCRIPTION_CONTRACTS_CREATE', path: '/api/webhooks/shopify-subscriptions' },
  { topic: 'SUBSCRIPTION_CONTRACTS_UPDATE', path: '/api/webhooks/shopify-subscriptions' },
  { topic: 'ORDERS_PAID', path: '/api/webhooks/shopify-orders' },
];

async function registerWebhook(topic, url) {
  const res = await fetch(`https://${STORE_DOMAIN}/admin/api/2025-04/graphql.json`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Shopify-Access-Token': ACCESS_TOKEN,
    },
    body: JSON.stringify({
      query: `
        mutation RegisterWebhook($topic: WebhookSubscriptionTopic!, $url: URL!) {
          webhookSubscriptionCreate(topic: $topic, webhookSubscription: {
            format: JSON
            callbackUrl: $url
          }) {
            webhookSubscription { id topic callbackUrl }
            userErrors { field message }
          }
        }
      `,
      variables: { topic, url },
    }),
  });

  const body = await res.json();
  const result = body.data?.webhookSubscriptionCreate;

  if (!res.ok || body.errors || !result) {
    console.error(`❌ ${topic}: unexpected response (HTTP ${res.status})`);
    console.error(JSON.stringify(body, null, 2));
    return;
  }

  if (result.userErrors?.length) {
    console.error(`❌ ${topic}:`, result.userErrors[0].message);
  } else {
    console.log(`✅ ${topic} → ${result.webhookSubscription.callbackUrl}`);
  }
}

for (const { topic, path } of TOPICS) {
  await registerWebhook(topic, `${SITE_URL}${path}`);
}