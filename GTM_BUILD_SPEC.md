# GTM build spec — Phase 2 tags/trigger

Companion to `ANALYTICS_FRAMEWORK.md` §4. The code side (§4.2/§4.3) is done —
`src/lib/tracking.ts` pushes every P0 funnel event to `window.dataLayer`,
alongside the existing direct GA4/Meta/Clarity calls (nothing removed yet,
see "Cutover" below). This doc is the GTM-console side: build these once you
have container access, validate in Preview mode, then come back for cutover.

## Events already firing to dataLayer today

| `fh_event_name` | Fires from | `fh_properties` |
|---|---|---|
| `product_viewed` | `ProductPageInit.tsx`, PDP mount | `variant_id, price, currency` |
| `purchase_option_selected` | `PurchaseSelector.tsx`, radio click | `variant_id, option` (`subscribe`\|`once`) |
| `prelaunch_waitlist_joined` | `useWaitlistSignup.ts`, on successful submit | `source` |
| `checkout_redirected` | `AddToCartButton.tsx` (currently dead code — unused, real-checkout path) | `variant_id, price, currency` |

All properties also carry `fh_aid` automatically (read from the `fh_aid`
cookie by `tracking.ts`).

## 1. Trigger

**Name:** `fh_event`
**Type:** Custom Event
**Event name:** `fh_event`
**Fires on:** All Custom Events matching `fh_event`

## 2. Data Layer Variables to create

| Variable name | Data Layer Variable Name |
|---|---|
| `DLV - fh_event_name` | `fh_event_name` |
| `DLV - fh_properties` | `fh_properties` |

(Individual property variables like `DLV - fh_properties.variant_id` if a
given tag needs a flat value rather than the whole object — add per-tag as
needed rather than pre-building all of them speculatively.)

## 3. Tags to build, one per destination

### GA4 Event tag
- Tag type: Google Analytics: GA4 Event
- Configuration tag: existing GA4 config (or a new GA4 Configuration tag,
  replacing the inline `gtag('config', ...)` in `layout.tsx` per §4.1 —
  decide during build whether to migrate config into GTM too or leave it
  direct and just add this event tag alongside)
- Event name: `{{DLV - fh_event_name}}`
- Event parameters: map from `{{DLV - fh_properties}}` (variant_id → item_id,
  price → value, currency → currency, etc. — match the existing `ga4*()`
  parameter shapes in `src/lib/ga4.ts` so nothing changes shape-wise on the
  GA4 side)
- Trigger: `fh_event`

### Meta Pixel Event tag
- Tag type: Custom HTML (no official Meta template) or community template
- Fire `fbq('track', ...)` mapped from `fh_event_name`:
  `product_viewed` → `ViewContent`, `prelaunch_waitlist_joined` → `Lead`,
  `checkout_redirected` → `InitiateCheckout`. `purchase_option_selected` has
  no natural Meta standard event — skip it for Meta, GA4/PostHog only.
- Trigger: `fh_event`

### Clarity tag
- Per §4.1, verify a reliable Clarity GTM template exists during build; if
  not, leave Clarity on its current direct `trackEvent()` calls indefinitely
  rather than forcing a fit.
- Trigger: `fh_event`, if a template is used

### PostHog tag
- Official PostHog GTM template (search the GTM Community Template Gallery)
- Project API key: from §9 item 1 (the PostHog **project** key, not the
  personal one)
- Host: `https://eu.i.posthog.com` — matches the existing `posthog-node`
  config in `src/lib/posthog-server.ts` and TRACKING_PLAN §3.2. Do not use
  the default US cloud host.
- Event name: `{{DLV - fh_event_name}}`, properties from
  `{{DLV - fh_properties}}`
- Trigger: `fh_event`

## 4. Preview-mode QA checklist (per event, before publishing)

- [ ] Event fires exactly once per real user action (not double-fired —
      check that the existing direct call for the same action isn't also
      still landing in the same destination under a different name)
- [ ] `fh_properties` arrives with the expected shape at each destination
- [ ] `fh_aid` is present and non-empty
- [ ] All four tags configured for that event actually received it in
      Preview's tag-firing summary
- [ ] Test against a staging deploy, not production

## 5. Cutover (only after every event above passes Preview QA)

Once validated, remove the matching direct call from the component (the
`trackEvent()` / `ga4*()` / `pixel*()` lines already in place) so each event
fires exactly once, through GTM. Do this one event at a time, not as one
big-bang change — each removal is its own small, revertible commit.

## Still blocked on (ANALYTICS_FRAMEWORK.md §9)

1. GTM container access
2. PostHog personal API key (reporting) + project API key (this tag)
3. Confirm report recipient email
4. Clarity Data Export API access (unrelated to this doc, needed for Phase 5)
