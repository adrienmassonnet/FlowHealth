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
  KLAVIYO_PRIVATE_API_KEY=<klaviyo private key>
# SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected automatically for
# Edge Functions on your own project — no need to set them by hand.
```

After deploying, copy the function's invoke URL (shown in the deploy output,
or under Project Settings → Edge Functions) and paste it into the Tally
form's webhook integration settings.

## Field labels this function expects

The function matches Tally fields by their exact question label (see
`fieldValue()` in `index.ts`), since field IDs aren't stable and the form is
still provisional. If you rename a question in Tally, update the matching
label string here too:

`Email`, `Order ID`, `Days Since Order`, `Star Rating`, `Review`,
`Submit anonymously`, `Focus`, `Energy`, `Clarity`, `Motivation`, `Mood`.
