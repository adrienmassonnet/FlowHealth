# flow-reviews-webhook

Tally webhook target for the review flow. See `../../migrations/003_flow_reviews.sql`
for the table/views this function writes to and reads from, and
`Flow — Review System Brief` for the full spec.

## Deploy (run these yourself — secrets are yours to provision)

```bash
# One-time: link this repo to your Supabase project
supabase link --project-ref <your-project-ref>

# Push the schema
supabase db push

# Deploy the function
supabase functions deploy flow-reviews-webhook

# Set the secrets the function reads via Deno.env.get(...)
supabase secrets set \
  SHOPIFY_STORE_DOMAIN=<your-store>.myshopify.com \
  SHOPIFY_ADMIN_ACCESS_TOKEN=<shopify admin token> \
  KLAVIYO_PRIVATE_API_KEY=<klaviyo private key> \
  TALLY_WEBHOOK_SECRET=<same value you set as Tally's signing secret> \
  POSTHOG_KEY=<same value as NEXT_PUBLIC_POSTHOG_KEY in the Next.js app> \
  POSTHOG_HOST=<same value as NEXT_PUBLIC_POSTHOG_HOST, e.g. https://eu.i.posthog.com>
# SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected automatically for
# Edge Functions on your own project — no need to set them by hand.
```

PostHog isn't required for the review to save — if `POSTHOG_KEY`/`POSTHOG_HOST`
are unset, the function just skips that call and logs nothing. When set, every
review fires a `product_review_submitted` event (rating, attribute flags,
anonymity, days since order — no email, no review text) so trends show up in
PostHog Insights next to the existing ritual events.

The function is deployed with `--no-verify-jwt` since Tally can't send a
Supabase auth header — this makes the URL a public, unauthenticated endpoint
unless `TALLY_WEBHOOK_SECRET` is set. **Enable "Add a signing secret" in
Tally's webhook settings and use the same value**, or anyone with the URL can
POST fake reviews (see [Tally's webhook docs](https://tally.so/help/webhooks#add-a-signing-secret)).

After deploying, copy the function's invoke URL (shown in the deploy output,
or under Project Settings → Edge Functions) and paste it into the Tally
form's webhook integration settings.

## Field labels this function expects

The function matches Tally fields by their exact question label (see
`findField()` in `index.ts`), checked directly against the live form
(`rjXGyL`, "Flow — How's it going?") via the Tally connector. If you reword
a question in Tally, update the matching label string here too:

- Hidden fields: `order_id`, `email`, `days_since_order`
- Rating (1-5): `Overall, how would you rate Flow?`
- Review text: `Tell us about your experience`
- Anonymous checkbox: `Tick to keep your review anonymous`
- Felt-improvement questions (5-point scale: Feels worse / No change /
  Slightly better / Noticeably better / Much better — "Slightly better" and
  above counts as reported improvement):
  `Steady mental focus`, `Sustained and stable energy`,
  `Mental clarity (ease in absorbing and retaining information)`,
  `General motivation`, `Overall mood`
