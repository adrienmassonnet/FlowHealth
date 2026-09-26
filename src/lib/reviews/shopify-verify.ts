// Shopify Admin API — order verification for the self-serve "Write a
// review" flow. Mirrors src/lib/ritual/shopify-admin.ts's pattern (that one
// gates on a specific ritual SKU; this one just needs any real, non-
// cancelled/refunded Flow order — any customer who bought anything from us
// is eligible to review).

interface ShopifyOrder {
  id: number;
  email: string;
  financial_status: string;
  cancelled_at: string | null;
  created_at: string;
}

interface ShopifyOrdersResponse {
  orders: ShopifyOrder[];
}

async function fetchOrders(email: string): Promise<ShopifyOrder[]> {
  const store = process.env.SHOPIFY_STORE_DOMAIN;
  const token = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
  if (!store || !token) throw new Error('Missing Shopify admin credentials');

  const url = `https://${store}/admin/api/2024-01/orders.json?email=${encodeURIComponent(email)}&status=any&limit=10`;
  const res = await fetch(url, {
    headers: {
      'X-Shopify-Access-Token': token,
      'Content-Type': 'application/json',
    },
    next: { revalidate: 0 }, // never cache — always fresh
  });

  if (!res.ok) {
    throw new Error(`Shopify API error: ${res.status}`);
  }

  const data = (await res.json()) as ShopifyOrdersResponse;
  return data.orders ?? [];
}

export interface ReviewEligibility {
  eligible: boolean;
  orderId: string | null;
  daysSinceOrder: number | null;
}

const INELIGIBLE: ReviewEligibility = { eligible: false, orderId: null, daysSinceOrder: null };

export async function verifyReviewEligibility(email: string): Promise<ReviewEligibility> {
  try {
    const orders = await fetchOrders(email);

    // Most recent qualifying order — orders.json is already newest-first.
    for (const order of orders) {
      if (order.cancelled_at) continue;
      if (order.financial_status === 'refunded' || order.financial_status === 'voided') continue;

      const daysSinceOrder = Math.floor((Date.now() - new Date(order.created_at).getTime()) / (1000 * 60 * 60 * 24));
      return { eligible: true, orderId: String(order.id), daysSinceOrder };
    }

    return INELIGIBLE;
  } catch (err) {
    console.error('[shopify-verify] verifyReviewEligibility error:', err);
    // Fail closed — don't grant a review link on API error.
    return INELIGIBLE;
  }
}
