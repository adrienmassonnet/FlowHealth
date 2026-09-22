import { createHmac } from 'crypto';
import { captureServerEvent } from '@/lib/posthog-server';

// Fires on Shopify's `orders/paid` webhook topic. This is the only place a completed
// purchase can be observed at all — checkout happens on Shopify's own hosted domain
// (see TRACKING_PLAN.md §4), so there is no page in this Next.js app where a client-side
// "purchase" event could ever fire. fh_aid, attached as a cart attribute in
// src/lib/shopify.ts createCheckout(), rides along on the order as a note attribute and
// is how we tie this event back to the anonymous browser session that started checkout.

interface ShopifyOrderPayload {
  note_attributes?: Array<{ name: string; value: string }>;
  current_total_price?: string;
  currency?: string;
  line_items?: Array<{
    variant_id?: number | string;
    selling_plan_allocation?: unknown;
  }>;
}

function verifyShopifyHmac(body: string, hmacHeader: string): boolean {
  const secret = process.env.SHOPIFY_WEBHOOK_SECRET!;
  const digest = createHmac('sha256', secret).update(body, 'utf8').digest('base64');
  return digest === hmacHeader;
}

export async function POST(req: Request) {
  const body = await req.text();
  const hmac = req.headers.get('x-shopify-hmac-sha256') ?? '';

  if (!verifyShopifyHmac(body, hmac)) {
    return new Response('Unauthorized', { status: 401 });
  }

  try {
    const payload = JSON.parse(body) as ShopifyOrderPayload;

    const anonymousId = payload.note_attributes?.find((a) => a.name === 'fh_aid')?.value;
    if (!anonymousId) return new Response('OK', { status: 200 }); // pre-fh_aid order, nothing to tie it to

    const firstLine = payload.line_items?.[0];

    await captureServerEvent(anonymousId, 'order_completed', {
      order_value: payload.current_total_price,
      currency: payload.currency,
      variant_id: firstLine?.variant_id,
      purchase_type: firstLine?.selling_plan_allocation ? 'subscribe' : 'once',
    });
  } catch {
    // Always return 200 to Shopify to prevent retries on our processing errors
  }

  return new Response('OK', { status: 200 });
}
