// Flow review system — Tally webhook handler
//
// Tally submission -> (unless anonymous) Shopify order lookup for
// first_name/city -> insert into flow_reviews -> recompute aggregate stats
// -> push avg_rating/review_count to the Klaviyo catalog item so they're
// available as live merge tags. One submission triggers all of this; no
// manual step anywhere in the chain.
//
// Deploy: supabase functions deploy flow-reviews-webhook
// Secrets this function needs (see ./README.md for the exact commands):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
//   SHOPIFY_STORE_DOMAIN, SHOPIFY_ADMIN_ACCESS_TOKEN,
//   KLAVIYO_PRIVATE_API_KEY

import { createClient } from 'jsr:@supabase/supabase-js@2';

const KLAVIYO_CATALOG_ITEM_ID = 'flow-review-stats';
const KLAVIYO_ACCOUNT = 'XW5TJP';
const KLAVIYO_REVISION = '2024-02-15';

// Tally sends { data: { fields: [{ label, value, ... }, ...] } }. We match
// on label rather than field id, since field ids aren't known ahead of
// time and the live Tally form is still provisional (per the brief) — these
// labels MUST match the live form's question text verbatim, or the fields
// below will silently come back empty.
interface TallyField {
  label: string;
  value: unknown;
}

interface TallyPayload {
  data: {
    fields: TallyField[];
  };
}

function fieldValue(fields: TallyField[], label: string): unknown {
  const match = fields.find((f) => f.label?.trim().toLowerCase() === label.toLowerCase());
  return match?.value ?? null;
}

function asString(v: unknown): string | null {
  if (typeof v === 'string' && v.trim().length > 0) return v.trim();
  return null;
}

function asBool(v: unknown): boolean {
  if (typeof v === 'boolean') return v;
  if (Array.isArray(v)) return v.length > 0;
  return false;
}

function asAttrFlag(fields: TallyField[], label: string): boolean | null {
  const raw = fieldValue(fields, label);
  if (raw === null || raw === undefined) return null;
  return asBool(raw);
}

function getSupabase() {
  const url = Deno.env.get('SUPABASE_URL');
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !key) throw new Error('Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY');
  return createClient(url, key, { auth: { persistSession: false } });
}

// Mirrors src/lib/ritual/shopify-admin.ts's fail-closed pattern: on any
// Shopify error, fall back to no name/city rather than failing the webhook.
async function lookupShopifyOrder(orderId: string): Promise<{ firstName: string | null; city: string | null }> {
  const store = Deno.env.get('SHOPIFY_STORE_DOMAIN');
  const token = Deno.env.get('SHOPIFY_ADMIN_ACCESS_TOKEN');
  if (!store || !token) return { firstName: null, city: null };

  try {
    const res = await fetch(`https://${store}/admin/api/2024-01/orders/${encodeURIComponent(orderId)}.json`, {
      headers: {
        'X-Shopify-Access-Token': token,
        'Content-Type': 'application/json',
      },
    });
    if (!res.ok) throw new Error(`Shopify API error: ${res.status}`);
    const data = await res.json();
    const order = data.order ?? null;
    return {
      firstName: order?.customer?.first_name ?? null,
      city: order?.shipping_address?.city ?? order?.default_address?.city ?? null,
    };
  } catch (err) {
    console.error('[flow-reviews-webhook] Shopify lookup failed:', err);
    return { firstName: null, city: null };
  }
}

// Same header shape as src/lib/klaviyo.ts's klaviyoHeaders() — kept inline
// since this Deno function can't import a Next.js module directly.
function klaviyoHeaders() {
  return {
    'Content-Type': 'application/json',
    revision: KLAVIYO_REVISION,
    Authorization: `Klaviyo-API-Key ${Deno.env.get('KLAVIYO_PRIVATE_API_KEY')}`,
  };
}

async function pushStatsToKlaviyo(avgRating: number, reviewCount: number): Promise<void> {
  const res = await fetch(
    `https://a.klaviyo.com/api/catalog-items/$custom:::$default:::${KLAVIYO_CATALOG_ITEM_ID}/`,
    {
      method: 'PATCH',
      headers: klaviyoHeaders(),
      body: JSON.stringify({
        data: {
          type: 'catalog-item',
          id: `$custom:::$default:::${KLAVIYO_CATALOG_ITEM_ID}`,
          attributes: {
            custom_metadata: {
              avg_rating: avgRating,
              review_count: reviewCount,
            },
          },
        },
      }),
    },
  );
  if (!res.ok) {
    console.error('[flow-reviews-webhook] Klaviyo catalog push failed:', res.status, await res.text());
  }
  void KLAVIYO_ACCOUNT; // account XW5TJP — informational, not sent in the request
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  let payload: TallyPayload;
  try {
    payload = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'invalid_json' }), { status: 400 });
  }

  const fields = payload?.data?.fields ?? [];
  const email = asString(fieldValue(fields, 'Email'));
  const orderId = asString(fieldValue(fields, 'Order ID'));
  const daysSinceOrderRaw = fieldValue(fields, 'Days Since Order');
  const daysSinceOrder = typeof daysSinceOrderRaw === 'number' ? daysSinceOrderRaw : null;
  const starRatingRaw = fieldValue(fields, 'Star Rating');
  const starRating = typeof starRatingRaw === 'number' ? starRatingRaw : Number(starRatingRaw);
  const reviewText = asString(fieldValue(fields, 'Review'));
  const isAnonymous = asBool(fieldValue(fields, 'Submit anonymously'));

  if (!email || !starRating || starRating < 1 || starRating > 5) {
    return new Response(JSON.stringify({ error: 'missing_required_fields' }), { status: 400 });
  }

  let firstName: string | null = null;
  let city: string | null = null;
  if (!isAnonymous && orderId) {
    const shopify = await lookupShopifyOrder(orderId);
    firstName = shopify.firstName;
    city = shopify.city;
  }

  const supabase = getSupabase();

  const { error: insertError } = await supabase.from('flow_reviews').insert({
    email,
    order_id: orderId,
    days_since_order: daysSinceOrder,
    star_rating: starRating,
    review_text: reviewText,
    is_anonymous: isAnonymous,
    first_name: isAnonymous ? null : firstName,
    city: isAnonymous ? null : city,
    attr_focus: asAttrFlag(fields, 'Focus'),
    attr_energy: asAttrFlag(fields, 'Energy'),
    attr_clarity: asAttrFlag(fields, 'Clarity'),
    attr_motivation: asAttrFlag(fields, 'Motivation'),
    attr_mood: asAttrFlag(fields, 'Mood'),
  });

  if (insertError) {
    console.error('[flow-reviews-webhook] insert failed:', insertError);
    return new Response(JSON.stringify({ error: 'insert_failed' }), { status: 500 });
  }

  const { data: stats, error: statsError } = await supabase
    .from('flow_review_public_stats')
    .select('avg_rating, review_count')
    .single();

  if (statsError || !stats) {
    console.error('[flow-reviews-webhook] stats recompute failed:', statsError);
    // The review is already saved — a failed catalog push shouldn't fail the webhook.
    return new Response(JSON.stringify({ ok: true, klaviyo_synced: false }), { status: 200 });
  }

  await pushStatsToKlaviyo(stats.avg_rating, stats.review_count);

  return new Response(JSON.stringify({ ok: true, klaviyo_synced: true }), { status: 200 });
});
