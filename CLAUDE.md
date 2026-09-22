# FlowHealth — Claude Code Guide

## Product Vision

Single-product supplement brand. Every decision must serve one goal: convert a visitor into a confident buyer with zero friction.

- **Single product focus** — the entire site exists to sell one product
- **Mobile-first** — prioritize small screens for all layouts, interactions, performance
- **Frictionless** — minimize clicks, shorten path to checkout, prefer inline actions
- **Trust-driven** — ingredients, science, sourcing are content pillars, not afterthoughts
- CTA ("Buy Now" / "Add to Cart") must always be visible on mobile (sticky/floating)
- Performance: optimize images, minimize JS, target fast LCP on mobile

---

## Brand Identity

**Core idea: Presence, not Promise.** Flow sells readiness ("you are already capable — this removes what's in the way"), not aspiration. No future-tense promises. Present-tense reality.

### Design Pillars

| Pillar | Directive |
|---|---|
| **The Now** | Grounded, not futuristic. Organic textures, natural light, warm neutrals. No sci-fi, neon, or high-contrast tech UI. |
| **Subtle Transcendent** | Soft halos, barely-there gradients, motion that breathes. No crystals, Om symbols, or New Age language. |
| **Humble Confidence** | Self-assured, never loud. Generous whitespace. No superlatives. Let ingredients speak; let design whisper. |
| **Calm in Motion** | Blur transitions, subtle parallax, slow easing (600–900ms ease-out). No bounces, no aggressive hovers. |
| **Premium but Reachable** | Arc'teryx/Aesop, not Rolex/Supreme. No gold, marble, or exclusivity signals. |

### Colour
- **Primary:** `#1E1854` (deep indigo-navy) — use everywhere you'd use black
- **Dominant surfaces:** warm off-whites, soft greens, stone, mist
- **Avoid:** cold blues, neon, bright primaries, heavy black-and-white contrast
- Gradients: atmospheric (sky, fog, water), never decorative

### Typography
- Weight contrast over size contrast (semibold heading + regular body)
- Display text tracking: `−0.02em` to `−0.03em`
- Body line-height: `1.6–1.75`
- No all-caps; use small-caps/tracked uppercase only for quiet labels

### Motion
- Easing: `cubic-bezier(0.25, 0.1, 0.1, 1)` — long deceleration
- Entrance: 500–900ms | Micro-interactions: 200–300ms
- Use `backdrop-filter: blur()` as a depth signal
- Avoid: bounces, spring animations, instant state changes

### Avoid
- Generic Shopify theme look
- Aggressive social proof ("10,000 customers!")
- Clinical/pharmaceutical aesthetics
- Dark mode as a style statement (use darkness purposefully)
- Complexity for its own sake

---

## Tech Stack & Project

- **Shopify backend:** `flow-health-2.myshopify.com` (API `2025-04`)
- **Next.js 16** App Router, server components by default
- **React 19 / TypeScript 5** (strict) / **Tailwind CSS v4**
- **@shopify/storefront-api-client** for GraphQL

### Key Patterns
- All data fetching is server-side in page components — no SWR/React Query
- Only use `'use client'` when absolutely necessary (interaction/hooks)
- All Shopify queries/mutations live in `src/lib/shopify.ts`
- Shopify GraphQL functions: `getProducts()`, `getProduct(handle)`, `createCheckout(variantId, qty)`
- Routes: `/` listing · `/products/[handle]` detail · `/api/checkout` POST

### Checkout Flow
1. "Buy Now" → `AddToCartButton` → `POST /api/checkout`
2. `createCheckout()` calls Shopify `cartCreate` mutation → returns `checkoutUrl`
3. User redirected to Shopify-hosted checkout

### Conventions
- `@/` path alias for all imports
- `cdn.shopify.com` images whitelisted in `next.config.ts`
- Prices: `parseFloat(amount).toFixed(2)`
- Font: Outfit only (via `next/font/google`)

### Commands
```bash
npm run dev    # localhost:3000
npm run build
npm run lint
```

---

## Content & Copy

**Rule: All content must have a hardcoded fallback in `src/lib/content-data.ts`. Never hardcode content directly in `.tsx` files.**

Content layer priority: **Google Sheets → `content-data.ts` fallback**. The routing lives in `src/lib/content.ts`.

### What lives in `content-data.ts`

| Export | Covers |
|---|---|
| `homepageContent` | Hero tagline, headings, section labels, background images |
| `healthBenefits` | Benefit cards (number, label, title, description, image) |
| `resultsTimelineSteps` | Timeline steps (period, title, bullets) |
| `testimonials` | Quotes and author info |
| `ingredients` | Ingredient cards (name, dose, form, category, description, image) |
| `productHighlights` | Stat cards (value, unit, description) |
| `comparisonRows` | Comparison table rows |
| `savingsSupplements` | Savings breakdown supplements and prices |
| `philosophyPrinciples` / `philosophyBeliefs` | Philosophy section |
| `teamMembers` / `companyValues` / `milestones` | Who we are page |
| `faqItems` | FAQ questions and answers |
| `blogPosts` | Blog content |
| `homepageFeatureCards` | Homepage feature cards |
| `takeFlowSteps` | 3 usage step cards (how to consume Flow) |
| `morningRitualCards` | 8 philosophy/values cards (homepage rotating card) |
| `servicePillars` | 3 service info cards on product page (dispatch, delivery, returns) |
| `faqCategories` | FAQ category keys and labels (shared across FAQ + product page) |

---

## Content Layer — Contentful

Live content backend as of 2026-06-26 (superseded an earlier Google Sheets integration — `sheets.ts` was dead code and has been removed; if you see references to Sheets in older docs/commits, they're stale). Flow: `contentfulClient` (`src/lib/contentful.ts`) → `content.ts` (Contentful first, falls back to `content-data.ts` if the content type is empty or the fetch fails).

Each `getXxx()` export in `content.ts` follows the same pattern: fetch a Contentful content type via `cfetch`/`cfetchOne`, map fields to the existing static shape, and return the `content-data.ts` static value if Contentful returns nothing. Page components call `getXxx()` and never need to know which source served the data.

On-demand revalidation happens via the `/api/revalidate` webhook from Contentful; some pages also set `export const revalidate`.

### Product Meta fields (`productMeta` Contentful content type)

| Contentful field | Controls | Default (in `product-meta.ts`) |
|---|---|---|
| `priceSingleCHF` | Product price everywhere | 58.50 |
| `activeIngredients` | Ingredient count labels | 13 |
| `caloriesKcal` | Calorie display | 24 |
| `totalFormulaWeightG` | Formula weight display | 6.36 |
| `servingsPerBox` | Sachet count in savings breakdown | 30 |

**Rule: Always use `getProductMeta()` for product numbers — never hardcode or import from `PRODUCT_META`.**

```ts
// Server component
const meta = await getProductMeta();

// Client component — fetch in parent, pass as props
const meta = await getProductMeta();
return <MyClient activeIngredients={meta.activeIngredients} />;
```

### Adding a new Contentful-backed section
1. Add the content type in Contentful with matching field names
2. Add a `getXxx()` function in `src/lib/content.ts` using `cfetch`/`cfetchOne`, mapping fields to the shape the component expects
3. Add a static fallback in `src/lib/content-data.ts` (used if the Contentful content type is empty/unreachable)
4. Call `getXxx()` in the page server component

`CONTENT_MAP.md` and `content_map.csv` predate the Contentful migration — their `Source: Sheets` labels are stale (now served by Contentful/fallback per the pattern above). Don't trust those labels for individual fields until they're corrected; check `content.ts` directly instead.

---

## Tag-Driven PDP Content

The PDP renders a swappable `productHero` headline and reordered `healthBenefit` list based on a `contentTag` resolved from the `?campaign=` URL parameter.

**Pattern:**
- `resolveTagId(slug)` — looks up a `contentTag` entry by slug (React `cache()`-wrapped, deduped per request)
- `getEntriesForTag(contentType, tagSlug, fallback)` — generic, reused for every tag-aware content type. **Never add a new function per tag or a hardcoded `if (tag === 'x')` branch** — new personas/benefits are Contentful-only content changes, not code changes.
- Both wrapped in `unstable_cache`, tagged per Contentful content type (`contentful:{contentType}`), invalidated via `/api/revalidate` reading `sys.contentType.sys.id` from the webhook payload.

**Locked taxonomy** (dimension: `persona` | `benefit` | `blogCategory`):
- Personas: `entrepreneurs`, `athletes`, `hyper-thinkers`, `wellness-enthusiasts`, `general` (fallback)
- Benefits: reuses the 8 existing `healthBenefit` slugs as tag values — never duplicate as new tag text
- `blogCategory` (added 2026-09-20): `focus`, `ingredients`, `lifestyle`, `science` — the blog index filter
  pills (`BlogPostsClient.tsx`), now editor-managed via `getBlogCategories()`. Add/rename/reorder a category
  by creating a `contentTag` entry here, no code change. `blogPost.categoryTag` (Link → contentTag) is the
  managed field; the older free-text `blogPost.category` still works as a fallback for un-migrated posts —
  `mapBlogPost()` prefers `categoryTag` when linked.
- `blogPost.contentTags` (Link[] → contentTag, added 2026-09-20) reuses `persona`/`benefit` tags to drive
  the educational-landing-page "science" section — see that section below.

**Contentful plan is at its content-type cap.** The space has exactly 25 content types and creating a
26th returns `403 usageExceeded`. Confirmed by attempting to add a `blogCategory` content type — it failed;
the working fix was reusing the existing `contentTag` type with a new `dimension` value instead (adding
*fields* to an existing content type, e.g. `blogPost.categoryTag`/`contentTags`, is **not** blocked, only
new content types are). This means the `educationalLandingPage` content type referenced elsewhere in this
doc **does not exist live** — the `/learn/[slug]` pages are currently running entirely on the
`content-data.ts` fallback in production. Do not create a new content type without first confirming a
plan upgrade or freeing a slot (an unused type would need to be deleted — check with Adrien first).

**Currently wired:** `productHero.headline`, `healthBenefit` (reorder via tag match).
**Not yet wired** (do not assume tag-aware without confirming first): hero image, product description (Shopify-sourced, shared default by design), tab order (`ProductNavTabs.tsx`'s `TAB_GROUPS` — flattened via `.flatMap()` into one visual row, group labels unused at render, confirmed drop-in-swappable if this ever gets built), Timeline, Ingredients, How to Use, Testimonials, Product specs (all Contentful-connected but not tag-aware).

**Content variant handoffs arrive in a standard format:** tag(s), headline, benefit-lead override. Standard checklist per variant: check for an existing entry matching the tag combination first (report back with a link rather than duplicating), create/tag if none exists, publish, verify live via Delivery API, live-test with the actual `?campaign=` value.

**Tag governance:** `scripts/audit-content-tags.mjs` lists every `contentTag` entry and flags ones with zero references from `productHero` or `healthBenefit` ("orphaned" — exist in Contentful but link from nothing, so they have no visible effect). Read-only, never deletes anything. Run it quarterly; review any flagged tags with Adrien before deleting — no automatic deletion, ever. Note: `general` (the persona fallback) is expected to show as orphaned by design — it's the default, not meant to be referenced directly, not a real gap.

---

## Educational Landing Pages (`/learn/[slug]`)

Top-of-funnel, angle/persona-matched pages, layered on the **same** tag-resolution system as the
PDP — a repeatable template, not a one-off. First instance: `strategic-athletes`.

- **Route:** `src/app/learn/[slug]/page.tsx` (server component) + presentational pieces in
  `src/app/learn/[slug]/sections.tsx` (client component, `LearnHero` / `LearnScienceCards` /
  `LearnComparison`). `slug` is both the route param and the campaign/angle key; `?campaign=`
  overrides it for tag/blog matching, and every `utm_*` param plus `campaign` is forwarded to
  `/products/flow` on every CTA via `buildProductHref()`. `generateStaticParams` comes from
  `getEducationalLandingPageSlugs()` — adding a slug to the data automatically produces a static route,
  no route-file changes needed.
- **Content model — static-only today:** the `educationalLandingPage` Contentful content type is
  wired in `content.ts`/`contentful.ts` but does **not exist live** (space is at the 25-content-type
  plan cap; see "Content Layer — Contentful" above). Every page currently resolves 100% from the
  `educationalLandingPages` array in `content-data.ts`. Sub-content still comes from Contentful where
  it already has a home: blog posts (tag-matched), FAQ items (category-matched), ingredient
  name/image lookups (`ingredient` content type). **If the CF entry is ever created, adding fields to
  it is fine (not blocked); creating the *type* needs a freed content-type slot first.**
- **Sections (top to bottom):** hero → problem ("N systems" grid, exactly 4 cards, icons are
  positional in `SystemIcon` so `problemSystems` must stay in energy → focus → mood → coordination
  order) → dedicated ingredients section (grouped by system, exactly 2 ingredients per system,
  followed by a persona-agnostic "Flow contains N ingredients" classification-breakdown card) →
  science cards → comparison ("Flow at a glance" — persona-tailored heading/intro/spec tiles/price
  CTA on the left, a Flow-vs-alternative table on the right) → gated objections block (testimonials /
  certification, only if real) → FAQ (tabbed) → no site nav, no footer sticky CTA on these routes.
- **No nav, no sticky CTA:** `ChromeVisibility` (`src/app/components/ChromeVisibility.tsx`) hides the
  site `<Header>` for any path starting `/learn/` — prefix match, so it covers new slugs
  automatically. The mobile-sticky "Get Flow" bar was removed entirely for this archetype (industry
  convention for landing pages: no exit routes other than the CTA).
- **Science-section blog resolution** (`resolveScienceBlogPosts` in `content.ts`), priority order:
  1. `educationalLandingPage.blogPosts` references — hand-picked, kept in order (only reachable once
     the CF entry exists).
  2. **Tag-driven:** posts whose `blogPost.contentTags` (reference field → `contentTag`) link to the
     page slug, then to each `relatedTagSlugs` entry. Uses the generic `getEntriesForTag('blogPost',
     slug, [], {}, 'contentTags')` — same helper/architecture as the PDP's `productHero`/`healthBenefit`,
     just a different tag field name. **New personas/angles = tag a `contentTag` (dimension
     `blogCategory` or `campaign`) + tag some posts, no code.**
  3. Static `blogSlugs` list in `content-data.ts` — also matched against posts not yet in Contentful.
  4. Topped up to 3 with the most recent posts.
  Every blog post makes structure-function claims and promotes the product, so
  `blog-posts/[slug]/page.tsx` renders a fixed DSHEA disclaimer under the article — keep it.
- **FAQ resolution — important gotcha:** `getFaqItems()` fetches Contentful `faqItem` entries and, if
  **any** exist there (they do — real FAQ content was published earlier), returns *only* the CF list,
  completely ignoring `content-data.ts`'s static `faqItems` array. **Adding/editing FAQ copy for a
  landing page currently means publishing matching `faqItem` entries directly via the Contentful
  Management API** (see any of this repo's `scratchpad/*.js` CMA scripts for the pattern: POST
  `/entries` with `X-Contentful-Content-Type: faqItem`, then `PUT .../published`), not just editing
  the static fallback — the static edit is dead code until the CF list is ever emptied.
  `faqItems[].category` is a **global, flat string key shared by every page** (site FAQ, PDP FAQ, and
  every `/learn/*` page all read from the same pool, filtered by category). **Each persona's
  `faqGroups[].key` values must be prefixed uniquely** (e.g. `strategic-athletes` uses
  `athletes-basics` / `athletes-why` / `athletes-expect` / `athletes-trust`) — reusing a generic key
  like `product` or `safety` on a new persona page will surface site-wide generic FAQ content instead
  of (or mixed with) persona-specific questions; reusing another persona's prefix will leak that
  persona's questions onto the new page.
- **Gated content — never fabricate:** `showTestimonials` / `showGuarantee` / `showCertification`
  default `false`; the blocks render only when the flag is true AND the underlying fact/asset exists.
  No countdown/urgency mechanics.
- **Analytics:** `landing_page_viewed` / `landing_page_blog_card_click` / `landing_page_comparison_view`
  / `landing_page_cta_click` (in `FhEventName`, `tracking.ts`) fire generically off `slug`/`campaign` —
  no per-persona code needed. Clarity fires parallel `learn_${slug}_view` / `learn_hero_cta` /
  `learn_comparison_cta` / etc. events (`src/lib/clarity.ts`).
- **Adding a new angle/persona — checklist:**
  1. Add one object to `educationalLandingPages` in `content-data.ts` with a new unique `slug`. Fill
     every field on `EducationalLandingPage` — there are no optional/partial pages.
  2. `problemSystems`: exactly 4, in energy/focus/mood/coordination order (icons are positional, not
     content-driven).
  3. `problemIngredients`: exactly 2 per system (8 total), `match` must substring-match a real,
     *active* ingredient name from the live Contentful `ingredient` content type (query the Delivery
     API directly to confirm exact names — don't guess).
  4. `ingredientsTotalCount` / `ingredientsClassificationCounts`: derive from the same live ingredient
     list (active count + classification breakdown), not the static `content-data.ts` `ingredients`
     array, which is stale/legacy.
  5. `comparisonHeading` / `comparisonIntro` / `comparisonCompetitorName` / `comparisonPoints`: written
     fresh per persona — these used to be hardcoded in `sections.tsx` (a bug fixed 2026-09; don't
     reintroduce persona-specific copy into the shared component).
  6. `faqGroups`: unique category-key prefix (see gotcha above); publish matching `faqItem` entries to
     Contentful via the Management API — the static `faqItems` array alone will not render.
  7. Create a matching `contentTag` (dimension `campaign` or `blogCategory`) and tag relevant blog
     posts so the science section has real posts instead of falling back to "most recent 3".
  8. Route **all** new copy through the `compliance-reviewer` agent before publishing — every angle
     risks its own disease/performance-claim drift; don't assume the athlete-page fixes generalize.
  9. Verify: `tsc --noEmit`, `eslint`, `npm run build` (confirms the new slug appears as a static
     route), then a live browser check at `/learn/<new-slug>` and with a real `?campaign=` +
     `utm_*` query string to confirm attribution passes through to `/products/flow` unchanged.

---

## Content Editor Guide — where blog/FAQ classification actually lives

Space: `u04owy9lblh5` → https://app.contentful.com/spaces/u04owy9lblh5/entries (needs a Contentful
login with access to this space; ask whoever administers it for an invite if you don't have one).

**Editable in the Contentful web app, no code needed:**
- **Blog post topic/persona tagging** — open any `Blog Post` entry: the `Category Tag` field (single
  reference) is its topic (Science / Lifestyle / Ingredients / Focus), and `Content Tags` (multi-
  reference) is its persona/benefit tags (Athletes, Entrepreneurs, Hyper Thinkers, Wellness
  Enthusiasts, General, plus benefit tags like "Sharp Focus & Clarity"). Both are reference-picker
  fields — click in, search, select. This is what actually drives which posts a `/learn/[slug]` page's
  science section pulls in (`resolveScienceBlogPosts` in `content.ts`), not the older plain-text
  `Category`/`Tags` fields still visible on the same entries (those are legacy/display-only carryover
  and aren't read by the tag-matching resolver).
- **The tag taxonomy itself** — `Content Tag` entries (`https://app.contentful.com/spaces/u04owy9lblh5/content_types/contentTag/entries`)
  are the actual tag vocabulary: each has a `dimension` (`persona` / `benefit` / `blogCategory`), a
  `slug` (what code matches against) and a `label` (what shows in the UI — entries now display by
  `label` in the entry list; this was previously unset, so every tag entry showed up blank/untitled in
  the list view, fixed 2026-09). Adding a new persona tag here (e.g. a 6th persona) doesn't do anything
  by itself — a landing page's `relatedTagSlugs` (in `content-data.ts`, see below) has to reference its
  `slug`, and posts have to be tagged with it, before anything picks it up.
- **FAQ question/answer content** — `FAQ Item` entries: `Question`, `Answer`, `Category` (plain text —
  this is the field that groups questions into tabs) and `Order`. Fully editable in the CMS, including
  adding a brand-new category value on the fly.

**Code-only, not in Contentful — needs a developer + redeploy:**
- **Which FAQ categories become a *tab*, and what that tab is labeled** — this is the `faqGroups`
  array on each page's entry in `educationalLandingPages` (`src/lib/content-data.ts`), e.g.
  `{ key: 'athletes-basics', label: 'About Flow' }`. Contentful only holds the Q&A content and its flat
  `category` string; nothing in the CMS defines "these 5 categories should render as these 4 named
  tabs, in this order" — that structure lives in code. If someone renames a category in Contentful
  without updating the matching `faqGroups[].key` in code, that tab silently goes empty.
- **The rest of a `/learn/[slug]` page** — hero copy, the 4 problem systems, ingredient assignments,
  comparison heading/points, which blog-tag slugs to search — all of it is the
  `educationalLandingPages` array in `content-data.ts`. The `educationalLandingPage` Contentful content
  type exists in the codebase's type definitions but has **no live entries** (space is at its 25
  content-type plan limit), so nothing on this array is CMS-editable today. See "Adding a new
  angle/persona" above for the full field-by-field checklist.

**In short:** an editor with Contentful access can already rewrite/re-tag/re-categorize every blog post
and every FAQ question themselves, right now, with no code change. What they can't do without a
developer is add a new persona page, rename a FAQ tab, or change a page's structural copy (hero,
problem systems, comparison) — that's TypeScript, not CMS content.

---

## Analytics (Microsoft Clarity)

Project ID: `w3zpn726v1`

**Rule: Every new button or CTA must fire a Clarity event.**

```ts
import { trackEvent } from '@/lib/clarity';
trackEvent('event_name'); // {page}_{element} — lowercase, underscores
```

Examples: `homepage_hero_shop_flow`, `product_page_buy_now`, `header_get_flow_desktop`

- **Client components:** call `trackEvent()` in `onClick`
- **Server components:** use `<TrackedLink clarityEvent="..." />` from `src/app/components/TrackedLink.tsx`

<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->
