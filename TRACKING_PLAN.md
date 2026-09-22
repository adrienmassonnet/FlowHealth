# Flow Health — PostHog Tracking Plan

Status: draft v1 · Owner: [fill in] · Last updated: 2026-08-19

## 1. Purpose

PostHog becomes the single source of truth for **product analytics**: conversion
funnels, subscription/retention behavior, and experimentation. It is not
replacing every tool — see §2.

## 2. Where PostHog sits relative to the existing stack

The site currently runs four disconnected analytics tools (found in
`layout.tsx`, `src/lib/*`):

| Tool | Keep doing | Stop doing |
|---|---|---|
| **PostHog** | Funnels, retention, cohorts, experiments, session replay of *flagged* sessions | — |
| **Microsoft Clarity** | Unsampled session replay + heatmaps (its actual strength) | Being the de facto event taxonomy — its ~80 `trackEvent()` calls get ported to PostHog (§5) |
| **GA4** | Ad-platform-facing conversion signal (Google Ads bidding, channel attribution) | Being read as a source of truth for product decisions |
| **Meta Pixel** | Ad-platform-facing conversion signal (Meta bidding) | — |

Net effect: instrumentation calls don't disappear from components, they gain a
`posthog.capture()` alongside (or instead of, once migrated) the existing
`trackEvent()` / `gtag()` / `pixelInitiateCheckout()` calls.

## 3. Hard constraints (already decided, don't relitigate without compliance review)

1. **Anonymous only.** No `identify()`, no `alias()`, no email/name/order-ID as
   `distinctId` or event property. Matches the existing code comment in
   `src/lib/ritual/posthog.ts` and the privacy policy's "server-side events
   processed without consent" language. Funnel and retention analysis uses a
   **stable anonymous ID**, not a customer identity.
2. **EU hosting.** `https://eu.i.posthog.com`, matching the existing
   `posthog-node` client. Any new client-side SDK install must set the same
   host — the default US cloud host is not acceptable here (Swiss/EU
   customer base, existing privacy policy commitment to Frankfurt hosting).
3. **Consent gap is out of scope for this plan but flagged as a risk** — GTM,
   GA4, Meta Pixel and Clarity currently load unconditionally in
   `layout.tsx` with no visible consent gate outside the Ritual feature.
   Adding PostHog does not fix or worsen this; it inherits it. Flag to
   compliance/legal separately — [[flowhealth_brand_bible]]-adjacent, not a
   `compliance-reviewer` copy question, so raise it directly.

## 4. Identity strategy — the linchpin

**The hard part isn't event naming, it's that checkout happens off-domain.**
`AddToCartButton` / `PurchaseSelector` call `POST /api/checkout` →
`createCheckout()` → Shopify `cartCreate` → the browser is redirected to a
**Shopify-hosted** checkout URL. There is no Next.js order-confirmation page.
A client-side `purchase` event is therefore structurally impossible — it has
to come from the server, from Shopify, after the fact.

To connect a pre-checkout anonymous PostHog session to the eventual Shopify
order webhook, without using PII as the join key:

1. On first visit, set a first-party cookie `fh_aid` (anonymous ID, e.g.
   `crypto.randomUUID()`), read by both `posthog-js` (`distinct_id`) and
   server routes.
2. When `createCheckout()` builds the Shopify cart, attach `fh_aid` as a
   **cart attribute** (`cartAttributesUpdate` / `note_attributes`) so it
   round-trips through Shopify and appears on the resulting order payload.
3. Add a new `orders/paid` Shopify webhook (there's currently only
   `subscription_contracts/*` — see `src/app/api/webhooks/`) that reads
   `fh_aid` off the order's note attributes and calls
   `captureServerEvent(fh_aid, 'order_completed', {...})`, mirroring the
   existing pattern in `src/lib/ritual/posthog.ts`.
4. Client-side `posthog-js` needs to actually be installed — right now only
   `posthog-node` is in `package.json`. This is new work, not a config
   change.

Without steps 1–3, PostHog can see "added to cart" but can never see
"purchased," which makes funnel completion rate unmeasurable. This is the
first implementation priority (§8, Phase 1).

## 5. Naming convention

Match the existing Clarity taxonomy so migration is a rename, not a redesign:
`{area}_{element}_{action}`, snake_case, e.g. `product_page_buy_subscribe`,
`homepage_hero_shop_flow`. Server-side lifecycle events (already established
in `ritual/posthog.ts`) use `{noun}_{past_tense_verb}`, e.g. `otp_verified`,
`scan_valid` — keep that pattern for new server events too
(`order_completed`, not `complete_order`).

Property naming: `snake_case`, currency always as ISO code (`CHF`), money
values as decimal strings matching the existing `.toFixed(2)` convention in
`src/lib/shopify.ts` — don't silently switch to cents/integers.

## 6. Event catalog

Priority: **P0** = required for funnel math to work at all · **P1** = needed
for the stated goals (retention, attribution, experiments) · **P2** = nice to
have, port when convenient.

### 6.1 Acquisition / marketing attribution (P1)
| Event | Trigger | Key properties |
|---|---|---|
| `$pageview` (autocapture) | every route | `utm_source`, `utm_medium`, `utm_campaign` captured once per session via PostHog's built-in UTM autocapture |
| `homepage_hero_shop_flow`, `homepage_product_shop_now` | existing `TrackedLink` clicks in `page.tsx` | `link_href` |

### 6.2 Product page engagement (P2, port from Clarity as-is)
All existing `trackEvent()` calls in `AddToCartButton.tsx`,
`IngredientsAccordion.tsx`, `BenefitsTimeline.tsx`, `HealthCenter.tsx`,
`ProductNavTabs.tsx` — same event names, add a parallel `posthog.capture()`.
Not re-designed; just given a second destination.

### 6.3 Purchase intent — the funnel core (P0)
| Event | Trigger | Key properties |
|---|---|---|
| `product_viewed` | PDP mount | `variant_id`, `price`, `currency` |
| `purchase_option_selected` | `PurchaseSelector` radio change | `option`: `subscribe` \| `once` |
| `prelaunch_waitlist_joined` | `PurchaseSelector.handleCheckout` today (§9 — this is currently a waitlist signup, not real checkout; `AddToCartButton.tsx`, which does call real checkout, is unused dead code) | `variant_id`, `price`, `currency`, `purchase_type` |
| `checkout_started` | reserved name — wire up once real checkout ships (§9), replacing `prelaunch_waitlist_joined` at that point, not adding alongside it | `variant_id`, `price`, `currency`, `purchase_type` |
| `checkout_redirected` | after `/api/checkout` returns a URL, before `window.location.href` | `fh_aid` (so PostHog can later associate `order_completed` even though it arrives server-side under the same distinct_id) |

### 6.4 Purchase completion — server-side (P0, new)
| Event | Trigger | Key properties |
|---|---|---|
| `order_completed` | new `orders/paid` webhook, keyed by `fh_aid` from cart attributes (§4) | `order_value`, `currency`, `purchase_type`, `variant_id` — no email, no order ID beyond what's needed for dedupe (hash it if a stable key is needed) |

### 6.5 Subscription lifecycle (P1)
Mirror the events already firing to Klaviyo from
`src/app/api/webhooks/shopify-subscriptions/route.ts` — same trigger points,
add a PostHog capture next to the existing `trackKlaviyoEvent` call:
`subscription_created`, `subscription_paused`, `subscription_cancelled`,
`subscription_resumed`. Client-side, port `subscription_pause_confirm`,
`subscription_cancel_confirm`, `subscription_cancelled_reorder` from
`src/app/pages/subscription/page.tsx` (already exist, same treatment as §6.2).

### 6.6 Retention / Daily Ritual (P1, already instrumented — bring into the plan, don't rebuild)
`otp_sent`, `otp_verified`, `scan_valid`, `milestone_reached`,
`gap_nudge_sent`, `gap_return`, etc. already exist in
`src/lib/ritual/posthog.ts`. Only change: confirm these use the same `fh_aid`
scheme as §4 so ritual engagement can eventually be joined to acquisition
channel in PostHog (still anonymous — `fh_aid` is not PII).

### 6.7 Experimentation (P2, infra for later)
No PostHog feature flags in use yet. When the first experiment ships,
convention: flag keys `experiment-{area}-{short-name}`, e.g.
`experiment-pdp-subscribe-default`. Not building any experiments in this
pass — just reserving the naming slot so the first one doesn't set an
inconsistent precedent.

## 7. What's explicitly out of scope

- Fixing the missing consent gate on GTM/GA4/Meta Pixel/Clarity (§3.3) —
  flag to whoever owns compliance, don't fix silently as a side effect.
- Identified-user tracking (§3.1) — would need a privacy-policy /
  consent-copy change and compliance sign-off first.
- Migrating GA4/Meta Pixel events — they stay for ad-platform bidding
  signal, not touched here.

## 8. Implementation phases

1. **Identity plumbing (blocks everything else in §6.3–6.6 joining up) — done 2026-08-23:**
   `fh_aid` cookie (`src/lib/anonymous-id.ts`), cart-attribute pass-through
   (`src/lib/shopify.ts` `createCheckout`), `orders/paid` webhook handler
   (`src/app/api/webhooks/shopify-orders/route.ts`), and the server-side
   PostHog helper generalized from ritual-only to shared use
   (`src/lib/posthog-server.ts`, moved from `src/lib/ritual/posthog.ts`).
   Client-side `posthog-js` install is *not* part of this phase anymore —
   per ANALYTICS_FRAMEWORK.md §4, PostHog's GTM template handles client-side
   init, so that work moved into Phase 2 (GTM) below.
   Still needed before this phase is live end-to-end: the `orders/paid`
   webhook topic itself registered in the Shopify admin (§9), and real
   checkout shipping to replace the current waitlist flow (§9).
2. **GTM centralization + P0 funnel events:** ANALYTICS_FRAMEWORK.md §4
   (GTM audit, `pushTrackingEvent()` helper) + this doc's §6.3 — once real
   checkout exists, wire `checkout_started` there. §6.4's `order_completed`
   is already wired server-side from Phase 1 and needs no further work once
   the webhook is registered.
3. **P1 subscription + retention wiring:** §6.5 + confirming §6.6 shares the
   identity scheme.
4. **P2 backfill:** port the remaining ~70 Clarity click events at whatever
   pace is convenient — they don't block any funnel math.

## 9. Resolved: pre-launch state (was an open question)

Confirmed 2026-08-23: the live PDP (`src/app/products/[handle]/page.tsx`)
only renders `PurchaseSelector`, whose checkout button currently opens
`PreLaunchModal` (a waitlist signup) rather than real checkout.
`AddToCartButton.tsx` — the component that *does* call real checkout — is
dead code, imported nowhere. So today, nothing on the live site produces a
real `checkout_started` → `order_completed` sequence.

Naming consequence for §6.3: what fires today should be captured as
`prelaunch_waitlist_joined`, not `checkout_started` — using the funnel
event names for a waitlist signup would silently corrupt the funnel once
real checkout ships and the same names start meaning something else.
`checkout_started`/`order_completed` stay reserved for real checkout, wired
up when `PurchaseSelector` (or a replacement) actually calls `/api/checkout`.

Still open: who owns the Shopify webhook config (to add the `orders/paid`
subscription itself, in the Shopify admin) — the receiving code is now
built (§4/§8 Phase 1) but the webhook still needs to be registered on the
Shopify side.
