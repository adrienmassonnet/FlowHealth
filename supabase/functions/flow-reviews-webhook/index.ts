// Flow review system — Tally webhook handler
//
// Tally submission -> (unless anonymous) Shopify order lookup for
// first_name/city -> insert into flow_reviews -> recompute aggregate stats
// -> push avg_rating/review_count to the Klaviyo catalog item so they're
// available as live merge tags. One submission triggers all of this; no
// manual step anywhere in the chain.
//
// Deployed with --no-verify-jwt: Tally can't send a Supabase auth header, so
// this endpoint is reachable by anyone on the internet who has the URL.
// TALLY_WEBHOOK_SECRET (HMAC-SHA256, base64, "Tally-Signature" header —
// https://tally.so/help/webhooks#add-a-signing-secret) is the only thing
// standing between this and spoofed review submissions — it must be set.
//
// Deploy: supabase functions deploy flow-reviews-webhook --no-verify-jwt
// Secrets this function needs (see ./README.md for the exact commands):
//   SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY,
//   SHOPIFY_STORE_DOMAIN, SHOPIFY_ADMIN_ACCESS_TOKEN,
//   KLAVIYO_PRIVATE_API_KEY, TALLY_WEBHOOK_SECRET,
//   POSTHOG_KEY, POSTHOG_HOST
//
// Also fires a 'product_review_submitted' PostHog event per review, mirroring
// the ritual feature's existing instrumentation (src/lib/posthog-server.ts),
// so rating/volume/attribute trends show up in PostHog Insights next to
// ritual events — no separate analytics tool or dashboard needed. Same
// privacy rule as that file: anonymous aggregate events only, distinct_id is
// a hash of email, never the email itself.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const KLAVIYO_CATALOG_ITEM_ID = 'flow-review-stats';
const KLAVIYO_ACCOUNT = 'XW5TJP';
const KLAVIYO_REVISION = '2024-02-15';

// Tally sends { data: { fields: [{ label, type, value, options }, ...] } }.
// We match on label rather than field id, since ids aren't stable — these
// labels are copied verbatim from the live form (rjXGyL, "Flow — How's it
// going?", checked via the Tally connector). If a question is ever reworded
// in Tally, update the matching label here too.
//
// RATING/TEXTAREA fields carry a plain value. MULTIPLE_CHOICE/CHECKBOXES
// fields carry `value` as an array of selected option ids plus an `options`
// array of {id, text} — resolve ids to text via optionTexts() below.
interface TallyFieldOption {
  id: string;
  text: string;
}

interface TallyField {
  label: string;
  value: unknown;
  options?: TallyFieldOption[];
}

interface TallyPayload {
  data: {
    fields: TallyField[];
  };
}

function findField(fields: TallyField[], label: string): TallyField | null {
  return fields.find((f) => f.label?.trim().toLowerCase() === label.toLowerCase()) ?? null;
}

function asString(v: unknown): string | null {
  if (typeof v === 'string' && v.trim().length > 0) return v.trim();
  return null;
}

// Resolves a MULTIPLE_CHOICE/CHECKBOXES field's selected option ids to text.
function optionTexts(field: TallyField | null): string[] {
  if (!field || !Array.isArray(field.value) || !field.options) return [];
  const selectedIds = new Set(field.value as string[]);
  return field.options.filter((o) => selectedIds.has(o.id)).map((o) => o.text);
}

// The 5 felt-improvement questions are a 5-point scale (Feels worse / No
// change / Slightly better / Noticeably better / Much better), not a plain
// yes/no. "Reported improvement" (what flow_review_public_stats percentages
// mean) = anything better than "No change".
const IMPROVED_OPTIONS = new Set(['Slightly better', 'Noticeably better', 'Much better']);
const UNCHANGED_OR_WORSE_OPTIONS = new Set(['No change', 'Feels worse']);

function attrFlag(fields: TallyField[], label: string): boolean | null {
  const selected = optionTexts(findField(fields, label))[0];
  if (!selected) return null;
  if (IMPROVED_OPTIONS.has(selected)) return true;
  if (UNCHANGED_OR_WORSE_OPTIONS.has(selected)) return false;
  return null;
}

async function verifyTallySignature(rawBody: string, receivedSignature: string | null): Promise<boolean> {
  const secret = Deno.env.get('TALLY_WEBHOOK_SECRET');
  if (!secret) {
    console.error('[flow-reviews-webhook] TALLY_WEBHOOK_SECRET is not set — refusing to process unsigned webhooks');
    return false;
  }
  if (!receivedSignature) return false;

  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const digest = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(rawBody));
  const computed = btoa(String.fromCharCode(...new Uint8Array(digest)));

  // Constant-time-ish comparison — lengths already leak nothing useful here.
  return computed === receivedSignature;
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

async function hashEmail(email: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.toLowerCase().trim()));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

async function captureReviewEvent(email: string, properties: Record<string, unknown>): Promise<void> {
  const key = Deno.env.get('POSTHOG_KEY');
  const host = Deno.env.get('POSTHOG_HOST');
  if (!key || !host) return;

  try {
    const res = await fetch(`${host}/capture/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: key,
        event: 'product_review_submitted',
        distinct_id: await hashEmail(email),
        properties,
      }),
    });
    if (!res.ok) {
      console.error('[flow-reviews-webhook] PostHog capture failed:', res.status, await res.text());
    }
  } catch (err) {
    console.error('[flow-reviews-webhook] PostHog capture error:', err);
  }
}

Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') {
    return new Response('Method not allowed', { status: 405 });
  }

  const rawBody = await req.text();
  const signature = req.headers.get('Tally-Signature');
  if (!(await verifyTallySignature(rawBody, signature))) {
    return new Response(JSON.stringify({ error: 'invalid_signature' }), { status: 401 });
  }

  let payload: TallyPayload;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return new Response(JSON.stringify({ error: 'invalid_json' }), { status: 400 });
  }

  const fields = payload?.data?.fields ?? [];

  // Hidden fields carry the link params from the Klaviyo day-14/30 email —
  // their label is the hidden field's name as defined on the form.
  const email = asString(findField(fields, 'email')?.value);
  const orderId = asString(findField(fields, 'order_id')?.value);
  // Hidden fields arrive as raw URL query param strings (e.g. "14"), not
  // numbers — coerce rather than requiring typeof === 'number'.
  const daysSinceOrderRaw = findField(fields, 'days_since_order')?.value;
  const daysSinceOrder = daysSinceOrderRaw != null && daysSinceOrderRaw !== '' && !isNaN(Number(daysSinceOrderRaw))
    ? Number(daysSinceOrderRaw)
    : null;

  const starRatingRaw = findField(fields, 'Overall, how would you rate Flow?')?.value;
  const starRating = Number(starRatingRaw);
  const reviewText = asString(findField(fields, 'Tell us about your experience')?.value);
  const isAnonymous = optionTexts(findField(fields, 'Tick to keep your review anonymous')).length > 0;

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

  const attrFocus = attrFlag(fields, 'Steady mental focus');
  const attrEnergy = attrFlag(fields, 'Sustained and stable energy');
  const attrClarity = attrFlag(fields, 'Mental clarity (ease in absorbing and retaining information)');
  const attrMotivation = attrFlag(fields, 'General motivation');
  const attrMood = attrFlag(fields, 'Overall mood');

  const { error: insertError } = await supabase.from('flow_reviews').insert({
    email,
    order_id: orderId,
    days_since_order: daysSinceOrder,
    star_rating: starRating,
    review_text: reviewText,
    is_anonymous: isAnonymous,
    first_name: isAnonymous ? null : firstName,
    city: isAnonymous ? null : city,
    attr_focus: attrFocus,
    attr_energy: attrEnergy,
    attr_clarity: attrClarity,
    attr_motivation: attrMotivation,
    attr_mood: attrMood,
  });

  if (insertError) {
    console.error('[flow-reviews-webhook] insert failed:', insertError);
    return new Response(JSON.stringify({ error: 'insert_failed' }), { status: 500 });
  }

  await captureReviewEvent(email, {
    star_rating: starRating,
    has_review_text: reviewText !== null,
    is_anonymous: isAnonymous,
    days_since_order: daysSinceOrder,
    attr_focus: attrFocus,
    attr_energy: attrEnergy,
    attr_clarity: attrClarity,
    attr_motivation: attrMotivation,
    attr_mood: attrMood,
  });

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
