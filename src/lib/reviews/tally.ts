// The live Tally review form (see supabase/functions/flow-reviews-webhook)
// — its hidden fields (order_id, email, days_since_order) are only ever
// populated via these URL query params, never typed by the respondent.
// That's what makes a review submission trustworthy: normally this link
// only reaches a real customer via the Klaviyo day-14/30 email; the
// self-serve "Write a review" flow (src/lib/reviews/shopify-verify.ts)
// produces the exact same kind of link, gated by a real Shopify order
// lookup instead of a Klaviyo automation.
const TALLY_REVIEW_FORM_URL = 'https://tally.so/r/rjXGyL';

export function buildReviewFormUrl(email: string, orderId: string, daysSinceOrder: number): string {
  const params = new URLSearchParams({
    email,
    order_id: orderId,
    days_since_order: String(daysSinceOrder),
  });
  return `${TALLY_REVIEW_FORM_URL}?${params.toString()}`;
}
