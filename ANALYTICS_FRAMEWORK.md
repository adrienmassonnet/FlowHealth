# Flow Health — Analytics & Reporting Framework

Status: draft v2, expanded for sign-off · Companion to [TRACKING_PLAN.md](./TRACKING_PLAN.md)
Last updated: 2026-08-23

## 0. Alignment summary — read this section first

If you only check one section, check this one. Everything below is the
detail backing these claims.

**What we're building, in order:**
1. `fh_aid` anonymous-ID plumbing + `posthog-js` install (TRACKING_PLAN §4/§8 Phase 1)
2. GTM as the single dispatcher for all four client-side tools (§4 here)
3. Funnel/purchase/subscription events flowing through GTM into PostHog (TRACKING_PLAN §6, revised for GTM)
4. Six PostHog dashboards built to the exact spec in §1
5. A weekly Claude agent that reads those dashboards, writes a 4-part analysis, emails it (§7)

**What stays untouched:** GA4 and Meta Pixel keep serving ad-platform bidding
signal. Clarity keeps session replay/heatmaps. Neither gets removed — see
TRACKING_PLAN §2.

**Hard constraints that shape every decision below:** anonymous-only (no
identify/alias/PII), PostHog EU hosting, checkout is Shopify-hosted so
purchase completion is necessarily a server-side webhook event, not a
client-side one. Full detail in TRACKING_PLAN §3–4 — not repeated here.

**What this framework does NOT cover:** fixing the consent-gate gap on the
ad scripts, identified-user tracking, ad spend data ingestion beyond what's
needed for Panel A4. All flagged as separate, out-of-scope decisions.

**Three things I need from you before Phase 2 can start** — see §9.

---

## 1. Dashboard structure — six panels, built to spec

Single-product DTC site, so this is deliberately not a generic 40-widget
ecommerce dashboard. Six panels, each answering one question. Each row now
specifies the exact PostHog insight configuration — this is a build spec,
not a brainstorm; if we agree on this table, building it is mechanical.

### Panel A — Acquisition & Traffic
*"Where are visitors coming from, and is it changing?"*
| # | Graph/table | PostHog insight type | Series / breakdown | Filter | Default range |
|---|---|---|---|---|---|
| A1 | Sessions by channel, trended weekly | Trends, line | `$pageview` count, breakdown by `utm_source` | — | 8 weeks |
| A2 | New vs. returning visitor split | Trends, stacked bar | `$pageview` count, breakdown by `$is_identified`-equivalent → use `posthog session count per distinct_id` (first-seen vs. repeat via cohort filter, since we're anonymous-only) | — | weekly |
| A3 | Landing page performance | Trends table | `$pageview` count where `$current_url` = entry page, breakdown by `$current_url` | first pageview of session only (`$pathname` on session start) | 4 weeks |
| A4 | Campaign performance (paid) | Trends table | `checkout_started` count, breakdown by `utm_campaign` | `utm_medium` = `cpc` | 4 weeks — spend column populated manually until Supermetrics/ad-platform join exists (§3) |

### Panel B — Funnel & Conversion
*"Where do people fall out between landing and paying?"*
| # | Graph/table | PostHog insight type | Steps / series | Breakdown | Default range |
|---|---|---|---|---|---|
| B1 | Core funnel | Funnel | `$pageview` (PDP) → `purchase_option_selected` → `checkout_started` → `order_completed` | device type | 4 weeks, conversion window 7 days |
| B2 | Step-over-step conversion, trended | Funnel trend | same 4 steps | — | weekly, 8-week trend |
| B3 | One-time vs. subscribe split | Trends, pie | `purchase_option_selected` count, breakdown by `option` | — | 4 weeks |
| B4 | Checkout-started-not-completed | Funnel (2-step) | `checkout_started` → `order_completed`, inverted (show non-converters) | — | weekly — this is the metric `fh_aid` exists to make possible |
| B5 | Conversion rate by traffic source | Funnel | same as B1 | `utm_source` | 4 weeks |

### Panel C — Revenue
*"How much, and what's it made of?"*
| # | Graph/table | PostHog insight type | Series | Breakdown | Default range |
|---|---|---|---|---|---|
| C1 | Weekly revenue trend | Trends, line | `order_completed`, sum of `order_value` | — | 12 weeks |
| C2 | AOV trend | Trends, line | `order_completed`, average of `order_value` | — | 12 weeks |
| C3 | Revenue mix | Trends, stacked bar | `order_completed` sum of `order_value` | `purchase_type` | 8 weeks |
| C4 | Discount usage rate | Trends table | `order_completed` count where `discount_percent` > 0, as % of all `order_completed` | — | 4 weeks |

### Panel D — Subscription Health
*"Is the recurring-revenue engine working?"*
| # | Graph/table | PostHog insight type | Series | Breakdown | Default range |
|---|---|---|---|---|---|
| D1 | Active subscriber count | Trends, line, cumulative | `subscription_created` cumulative minus `subscription_cancelled` cumulative (two series, computed formula) | — | 12 weeks |
| D2 | Monthly churn rate | Trends, line | `subscription_cancelled` count ÷ active-at-period-start (formula series) | — | monthly, 6-month trend |
| D3 | Pause outcome | Funnel | `subscription_paused` → `subscription_resumed` OR `subscription_cancelled` (branching funnel, two saved insights) | — | 8 weeks |
| D4 | Win-back rate | Trends table | `subscription_cancelled_reorder` ÷ `subscription_cancelled`, as % | — | 8 weeks |

### Panel E — Retention / Daily Ritual engagement
*"Are buyers actually engaging post-purchase?"*
| # | Graph/table | PostHog insight type | Series | Breakdown | Default range |
|---|---|---|---|---|---|
| E1 | Ritual opt-in rate | Trends table | `otp_verified` count ÷ `order_completed` count | — | weekly |
| E2 | 10-day retention curve | Retention insight | Cohort event: first `scan_valid`; returning event: `scan_valid`; period: day | — | rolling, last 4 cohorts |
| E3 | Milestone completion | Funnel | `scan_valid` (day 1) → `milestone_reached` per milestone step (multi-step funnel, one step per milestone) | — | 8 weeks |
| E4 | Gap-return effectiveness | Funnel | `gap_nudge_sent` → `gap_return` | — | 8 weeks, conversion window 48h |

### Panel F — On-site UX signal (feeds "points of improvement")
*"What's causing friction, concretely?"*
| # | Graph/table | Source | Mechanism |
|---|---|---|---|
| F1 | Rage-click / dead-click sessions on PDP | Clarity | Clarity's own "Rage Clicks" / "Dead Clicks" smart filter, segmented to PDP URL. Pulled via Clarity Data Export API (see §7.3 — this is a dependency the weekly agent needs, not a PostHog insight) |
| F2 | PDP section engagement | PostHog Trends, bar | Count of `product_ingredient_card_open`, `product_timeline_stage_open`, `faq_question_accordion_open` (ported §6.2 events), breakdown by event name | weekly |
| F3 | Core Web Vitals on PDP | Not currently wired — gap, not a build item this pass | Would need `web-vitals` reporting to an endpoint or Vercel Analytics; flagged in §9, not scheduled |
| F4 | Top funnel exit points with replay links | Manual cross-reference | Take B1's largest drop-off step, filter Clarity session list by that page + date range, surface top 3 session replay links | weekly, done by the report agent (§7) as a lookup, not a saved dashboard tile |

## 2. Weekly analysis report — structure

Not a raw metrics dump. Four sections, in this order:

1. **Headline numbers** — revenue, orders, conversion rate, active subscribers,
   each with week-over-week delta and a 4-week sparkline. (Panels A–D, top-line
   only: A1 total, B1 overall conversion, C1, D1.)
2. **What moved and why** — any metric that moved >15% week-over-week gets one
   sentence of *hypothesis*, cross-referencing the funnel step (B) and channel
   (A) it's attributable to.
3. **Friction found this week** — pulled from Panel F: top 1–3 concrete UX
   issues, each with the specific page/component implicated.
4. **This week's improvement plan** — 2–4 concrete, scoped action items tied
   directly to §3, naming a component or funnel step, not "improve UX."

Full delivery mechanics — trigger, data sources, prompt design, output
format — are in §7, not here; this section is the *content* spec, §7 is the
*production* spec.

## 3. Cross-tool joins this framework requires

- **A4** needs ad spend, which lives in Google Ads/Meta, not PostHog. Not
  automating this pass — populate manually, or wire Supermetrics later
  (already available as an MCP tool in this environment if you want to
  automate it in a future pass).
- **F1/F4** live in Clarity, not PostHog — needs Clarity Data Export API
  access (§7.3, §9).
- **F3** has no data source yet at all — explicitly deferred (§1 Panel F,
  §9).
- **B1–E4** are entirely PostHog-native once TRACKING_PLAN Phase 1–2 ship.

## 4. Centralizing the tracking tools — GTM as single dispatcher

**Decision made:** components push one event to `window.dataLayer`, GTM
fans out to GA4, Meta Pixel, Clarity, and PostHog. One call site per event
instead of up to four.

### 4.1 Current state (what has to move into GTM)

Inline scripts in `layout.tsx` today, each currently configured *outside*
GTM even though GTM itself is loaded alongside them:
| Script | Current mechanism | Destination after migration |
|---|---|---|
| `gtag.js` (`G-F1B6SHB752`) | Direct `<Script>` tag + inline `gtag('config', ...)` | GA4 Configuration tag inside GTM, triggered by `dataLayer` events |
| GTM container | Direct `<Script>` | Unchanged — this is the dispatcher itself |
| Meta Pixel | Inline `<Script id="meta-pixel">` | Meta Pixel tag inside GTM |
| Clarity | Inline `<Script id="clarity-init">` | Clarity tag inside GTM (Clarity has a GTM template) or kept as direct load if no reliable community template exists — verify during build, not blocking this plan |
| PostHog | Not yet installed client-side | Official PostHog GTM template, added fresh |

### 4.2 `dataLayer` event schema

One shape for every custom event, so GTM triggers stay simple:
```
window.dataLayer.push({
  event: 'fh_event',              // fixed trigger name in GTM
  fh_event_name: 'product_page_buy_subscribe',  // TRACKING_PLAN §5 naming
  fh_properties: { variant_id, price, currency, purchase_type, fh_aid, ... }
});
```
A single GTM trigger (`event equals fh_event`) fans out to every
destination tag; each tag reads `fh_event_name`/`fh_properties` from
`dataLayer` variables. This replaces every direct `trackEvent()` /
`gtag()` / `pixelInitiateCheckout()` call site in the codebase with one
`pushTrackingEvent(name, properties)` helper (new, small,
`src/lib/tracking.ts`).

### 4.3 Migration mapping (representative, not exhaustive)

| Component | Current calls | After |
|---|---|---|
| `AddToCartButton.tsx` | `trackEvent()` + `ga4AddToCart()` + `ga4BeginCheckout()` | `pushTrackingEvent('checkout_started', {...})` |
| `PurchaseSelector.tsx` | `trackEvent()` + `pixelInitiateCheckout()` + `ga4BeginCheckout()` | `pushTrackingEvent('purchase_option_selected' / 'checkout_started', {...})` |
| Remaining ~70 Clarity-only calls (P2 in TRACKING_PLAN §8) | `trackEvent()` | `pushTrackingEvent(...)`, same event names, ported at P2 pace |

### 4.4 QA plan
GTM Preview mode against a staging deploy, checked per migrated component:
event fires once (not double-fired from a leftover direct call left in
place), correct `fh_properties` shape, all four destination tags received
it. Rollback is trivial — GTM changes are versioned and revertible from the
GTM console independent of a code deploy, which is the main practical
argument for this approach over Option 2.

## 5. Decisions log

- **Centralization:** GTM as single dispatcher (§4).
- **Weekly report:** scheduled Claude agent, delivered by email (§7).

## 6. Sequenced roadmap

Numbered across both documents, with dependencies made explicit.

| Phase | Work | Depends on | Doc |
|---|---|---|---|
| 1 | `fh_aid` cookie, `posthog-js` install (EU host), cart-attribute pass-through, `orders/paid` webhook | — | TRACKING_PLAN §4/§8 |
| 2 | GTM audit + `pushTrackingEvent()` helper + migrate P0 funnel events (§6.3–6.4) | Phase 1 (events need `fh_aid` in properties) | here §4 + TRACKING_PLAN §6.3–6.4 |
| 3 | Migrate P1 subscription + retention events through GTM | Phase 2 pattern established | TRACKING_PLAN §6.5–6.6 |
| 4 | Build the six PostHog dashboards to §1's spec | Phase 2–3 (events must exist and be flowing before an insight can be defined against them) | here §1 |
| 5 | Weekly report agent wired to read those dashboards + Clarity | Phase 4 | here §7 |
| 6 (ongoing, unblocked) | P2 backfill of remaining Clarity events through GTM | Phase 2 pattern established | TRACKING_PLAN §6.2, §8 |

Phase 6 can run in parallel with 3–5 — it doesn't block or get blocked by
anything else.

## 7. Weekly report agent — production spec

### 7.1 Trigger
A scheduled cloud agent (this environment's `schedule` skill / `CronCreate`),
not a Vercel cron — the weekly job needs to *write prose with judgment*
(§2 sections 2–4), which is exactly what a Claude session does and a
Next.js route doesn't. Cadence: weekly, a fixed day/time you choose (e.g.
Monday 08:00 CET, so it lands before the week's planning).

### 7.2 Data sources it queries each run
- **PostHog Insights/Trends API** (read-only personal API key) — pulls the
  saved insights from §1 Panels A–E for this week and the prior 4 weeks
  (needed for the sparklines and the >15% WoW threshold in §2.2).
- **Clarity Data Export API** — Panel F1/F4. Note: this API is
  comparatively new/limited (rate-limited, daily-aggregate-oriented) —
  needs a spike to confirm it can actually return rage-click session lists
  before Phase 5 is scheduled as done; flagged as a risk, not assumed.
- No database/PII access needed — everything above is either aggregate or
  anonymous per TRACKING_PLAN §3.

### 7.3 What the agent is instructed to do (not just fetch-and-format)
The prompt for this scheduled run needs to explicitly ask for judgment, or
it'll produce a numbers dump: pull the data, identify moves >15% WoW,
propose one hypothesis per move grounded in a *specific* funnel step or
channel (not "conversion went down"), pull Panel F findings, and produce
2–4 scoped action items naming a real component or page. This is a prompt
we write and refine together once Phase 4 dashboards exist to test against
— speccing it further now would be guessing without real data to calibrate
on.

### 7.4 Delivery
Email, reusing the existing Klaviyo transactional-event pattern already in
`src/app/api/cron/health-check/route.ts` (a "Weekly Analytics Report" event
→ your email), so no new provider is introduced. Recipient: confirm address
in §9.

## 8. What's explicitly out of scope

Carried over from TRACKING_PLAN §7, plus this framework's own additions:
- Consent-gate fix on GTM/GA4/Meta Pixel/Clarity.
- Identified-user tracking.
- Migrating GA4/Meta Pixel events off those platforms.
- Core Web Vitals instrumentation (Panel F3) — no data source exists yet;
  raise separately if it matters, don't fold it into this build silently.
- Automated ad-spend ingestion for Panel A4 — manual for now, Supermetrics
  wiring is a future pass if you want it.

## 9. What I need from you before Phase 2 starts

Phase 1 is built (TRACKING_PLAN.md §8) — the anonymous-ID cookie, the
checkout → cart-attribute → order-webhook chain, and the shared PostHog
server helper all exist in code now. What's still needed:

1. **PostHog personal API key** (read-only scope is enough for §7; Phase
   2's GTM template also needs a project API key for client-side init —
   this replaces the earlier "install `posthog-js` via npm" plan, see
   TRACKING_PLAN.md §8 Phase 1 note).
2. **GTM container access** (or confirmation of who has it, if not you) —
   Phase 2 can't start without being able to add tags/triggers.
3. ~~Confirm the email address~~ — **confirmed 2026-08-27**:
   `adrien.massonnet@gmail.com`, matching the existing `ALERT_EMAIL` in
   `health-check/route.ts`.
4. **Clarity Data Export API access** — needed for Phase 5 (Panel F1/F4).
   If this turns out to be impractical during the Phase 5 spike, F1/F4 get
   dropped from the automated report and stay a manual weekly check instead
   — flagging now so it's not a surprise later.
5. ~~Answer to TRACKING_PLAN §9~~ — **resolved 2026-08-23**: still
   pre-launch. `PurchaseSelector`'s checkout button currently opens a
   waitlist modal, not real checkout; `AddToCartButton.tsx` (the component
   that does call real checkout) turned out to be unused dead code. See
   TRACKING_PLAN.md §9 for the naming consequence — this now surfaces a
   **new open item**: who/when does real checkout replace the waitlist
   flow, since `checkout_started`/`order_completed` (Phase 2 and the whole
   of Panel B/C in §1) have no real data to measure until it does.
