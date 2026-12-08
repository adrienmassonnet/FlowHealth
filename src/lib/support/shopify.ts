import { fetchRetry } from './http';
import { countryGroup, orderDigits } from './config';

export interface Claim {
  date: string;
  issue_type: string;
  resolution: string;
  ticket_id: string;
  order_number: string;
  /** false for reactions: logged, but never counted towards the repeat-claim alert */
  counted: boolean;
}

export interface OrderSummary {
  orderId: string;
  customerId: string | null;
  createdAt: string;
  fulfilment: string;
  items: string[];
  trackingUrl: string | null;
  trackingNumber: string | null;
  carrier: string | null;
  country: string | null;
  claims: Claim[];
}

// Dev Dashboard apps have no permanent token: the client ID and secret are exchanged for one
// that lasts 24 hours (client credentials grant). The token is cached in memory and renewed
// shortly before it expires. If no client ID/secret is set, SHOPIFY_ADMIN_ACCESS_TOKEN is used.
let cached: { token: string; expiresAt: number } | null = null;

async function adminToken(store: string): Promise<string> {
  const id = process.env.SHOPIFY_CLIENT_ID;
  const secret = process.env.SHOPIFY_CLIENT_SECRET;
  if (!id || !secret) {
    const legacy = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
    if (!legacy) throw new Error('Missing Shopify admin credentials');
    return legacy;
  }
  if (cached && cached.expiresAt - Date.now() > 5 * 60_000) return cached.token;
  const res = await fetchRetry(`https://${store}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: id, client_secret: secret }),
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`Shopify token ${res.status}`);
  const json = (await res.json()) as { access_token: string; expires_in?: number };
  cached = { token: json.access_token, expiresAt: Date.now() + (json.expires_in ?? 86_400) * 1000 };
  return cached.token;
}

async function admin<T>(query: string, variables: Record<string, unknown>): Promise<T> {
  const store = process.env.SHOPIFY_STORE_DOMAIN;
  if (!store) throw new Error('Missing Shopify admin credentials');
  const call = async (token: string) =>
    fetchRetry(`https://${store}/admin/api/2025-04/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Access-Token': token },
      body: JSON.stringify({ query, variables }),
      cache: 'no-store',
    });
  let res = await call(await adminToken(store));
  if (res.status === 401 && cached) {
    cached = null; // expired early or rotated: fetch a new one once
    res = await call(await adminToken(store));
  }
  if (!res.ok) throw new Error(`Shopify ${res.status}`);
  const json = await res.json();
  if (json.errors?.length) throw new Error(json.errors[0].message);
  return json.data as T;
}

export function parseClaims(value: string | null | undefined): Claim[] {
  if (!value) return [];
  try {
    const list = JSON.parse(value);
    return Array.isArray(list) ? (list as Claim[]) : [];
  } catch {
    return [];
  }
}

export function recentClaims(claims: Claim[], months = 12): Claim[] {
  const cutoff = new Date();
  cutoff.setMonth(cutoff.getMonth() - months);
  return claims.filter((c) => new Date(c.date) >= cutoff);
}

/** Looks the order up by number and confirms the email. Returns null for any mismatch. */
export async function findOrder(orderNumber: string, email: string): Promise<OrderSummary | null> {
  const digits = orderDigits(orderNumber);
  const data = await admin<{
    orders: {
      nodes: Array<{
        id: string;
        email: string | null;
        createdAt: string;
        displayFulfillmentStatus: string;
        shippingAddress: { countryCodeV2: string | null } | null;
        lineItems: { nodes: Array<{ title: string; quantity: number }> };
        fulfillments: Array<{ trackingInfo: Array<{ number: string | null; url: string | null; company: string | null }> }>;
        customer: { id: string; email: string | null; metafield: { value: string } | null } | null;
      }>;
    };
  }>(
    `query SupportOrder($q: String!) {
      orders(first: 1, query: $q) {
        nodes {
          id email createdAt displayFulfillmentStatus
          shippingAddress { countryCodeV2 }
          lineItems(first: 5) { nodes { title quantity } }
          fulfillments(first: 1) { trackingInfo { number url company } }
          customer { id email metafield(namespace: "support", key: "claims") { value } }
        }
      }
    }`,
    { q: `name:#${digits}` },
  );

  const o = data.orders.nodes[0];
  if (!o) return null;
  const given = email.trim().toLowerCase();
  const matches = [o.email, o.customer?.email].some((e) => e && e.trim().toLowerCase() === given);
  if (!matches) return null;

  const track = o.fulfillments[0]?.trackingInfo[0];
  return {
    orderId: o.id,
    customerId: o.customer?.id ?? null,
    createdAt: o.createdAt,
    fulfilment: o.displayFulfillmentStatus,
    items: o.lineItems.nodes.map((l) => `${l.quantity} x ${l.title}`),
    trackingUrl: track?.url ?? null,
    trackingNumber: track?.number ?? null,
    carrier: track?.company ?? null,
    country: o.shippingAddress?.countryCodeV2 ?? null,
    claims: parseClaims(o.customer?.metafield?.value),
  };
}

export interface CustomerLookup {
  customerId: string;
  country: string | null;
  claims: Claim[];
}

/** Used for issues with no order check: tags the ticket customer / not-customer. */
export async function findCustomerByEmail(email: string): Promise<CustomerLookup | null> {
  const data = await admin<{
    customers: {
      nodes: Array<{
        id: string;
        email: string | null;
        defaultAddress: { countryCodeV2: string | null } | null;
        metafield: { value: string } | null;
      }>;
    };
  }>(
    `query SupportCustomer($q: String!) {
      customers(first: 1, query: $q) {
        nodes {
          id email
          defaultAddress { countryCodeV2 }
          metafield(namespace: "support", key: "claims") { value }
        }
      }
    }`,
    { q: `email:"${email.replace(/"/g, '')}"` },
  );
  const c = data.customers.nodes[0];
  if (!c || c.email?.toLowerCase() !== email.trim().toLowerCase()) return null;
  return {
    customerId: c.id,
    country: c.defaultAddress?.countryCodeV2 ?? null,
    claims: parseClaims(c.metafield?.value),
  };
}

export { countryGroup };

/** Writes the claims list back and keeps the support-claim / support-repeat tags in step. */
export async function saveClaims(customerId: string, claims: Claim[]): Promise<void> {
  const kept = recentClaims(claims);
  await admin(
    `mutation SaveClaims($m: [MetafieldsSetInput!]!) {
      metafieldsSet(metafields: $m) { userErrors { message } }
    }`,
    { m: [{ ownerId: customerId, namespace: 'support', key: 'claims', type: 'json', value: JSON.stringify(kept) }] },
  );

  const counted = kept.filter((c) => c.counted).length;
  const add: string[] = [];
  const remove: string[] = [];
  if (counted >= 1) add.push('support-claim'); else remove.push('support-claim');
  if (counted >= 2) add.push('support-repeat'); else remove.push('support-repeat');

  if (add.length) {
    await admin(`mutation($id: ID!, $t: [String!]!) { tagsAdd(id: $id, tags: $t) { userErrors { message } } }`, { id: customerId, t: add });
  }
  if (remove.length) {
    await admin(`mutation($id: ID!, $t: [String!]!) { tagsRemove(id: $id, tags: $t) { userErrors { message } } }`, { id: customerId, t: remove });
  }
}

/** Daily cron: prune claims older than 12 months on every customer tagged support-claim. */
export async function pruneAllClaims(): Promise<number> {
  let after: string | null = null;
  let touched = 0;
  for (let page = 0; page < 20; page++) {
    const data: {
      customers: {
        pageInfo: { hasNextPage: boolean; endCursor: string | null };
        nodes: Array<{ id: string; metafield: { value: string } | null }>;
      };
    } = await admin(
      `query($after: String) {
        customers(first: 50, after: $after, query: "tag:support-claim") {
          pageInfo { hasNextPage endCursor }
          nodes { id metafield(namespace: "support", key: "claims") { value } }
        }
      }`,
      { after },
    );
    for (const c of data.customers.nodes) {
      const all = parseClaims(c.metafield?.value);
      if (recentClaims(all).length !== all.length) {
        await saveClaims(c.id, all);
        touched++;
      }
    }
    if (!data.customers.pageInfo.hasNextPage) break;
    after = data.customers.pageInfo.endCursor;
  }
  return touched;
}
