import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import {
  getEducationalLandingPage,
  getEducationalLandingPageSlugs,
  getTestimonials,
  getProductMeta,
} from '@/lib/content';
import { getProducts } from '@/lib/shopify';
import { TestimonialCarousel } from '@/components/ui/testimonial-carousel';
import { FAQ } from '@/components/ui/faq-tabs';
import {
  LearnInit,
  LearnHero,
  LearnScienceCards,
  LearnComparison,
} from './sections';

// Educational (top-of-funnel) landing page archetype.
// Route param `slug` is the campaign/angle key (e.g. "strategic-athletes"),
// resolved against the same tag system as the PDP. `?campaign=` overrides it
// for paid links so UTM attribution stays identical to the PDP.
export const revalidate = 3600;

type PageProps = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateStaticParams() {
  const slugs = await getEducationalLandingPageSlugs();
  return slugs.map((slug) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const page = await getEducationalLandingPage(slug);
  if (!page) return {};
  return {
    title: page.seoTitle,
    description: page.seoDescription,
    openGraph: { title: page.seoTitle, description: page.seoDescription, type: 'article' },
    alternates: { canonical: `/learn/${slug}` },
  };
}

function buildProductHref(campaign: string, sp: Record<string, string | string[] | undefined>) {
  const params = new URLSearchParams();
  params.set('campaign', campaign);
  for (const key of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']) {
    const v = sp[key];
    if (typeof v === 'string' && v) params.set(key, v);
  }
  return `/products/flow?${params.toString()}`;
}

// One icon per problem "system", in the same order as content-data.ts
// problemSystems: energy, focus, mood, physical stress.
function SystemIcon({ i }: { i: number }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.6,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  if (i === 0) return <svg {...common}><path d="M13 2 4 14h7l-1 8 10-12h-7l1-8z" /></svg>;
  if (i === 1) return <svg {...common}><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4" /><circle cx="12" cy="12" r="0.5" /></svg>;
  if (i === 2) return <svg {...common}><circle cx="12" cy="12" r="9" /><path d="M8 14s1.5 2 4 2 4-2 4-2" /><path d="M9 9h.01M15 9h.01" /></svg>;
  // Coordination — a dot tracing a timed circular path
  return <svg {...common}><circle cx="12" cy="12" r="7" strokeDasharray="2 3" /><circle cx="12" cy="5" r="1.4" fill="currentColor" stroke="none" /></svg>;
}

export default async function EducationalLandingPage({ params, searchParams }: PageProps) {
  const { slug } = await params;
  const sp = await searchParams;
  const campaignParam = typeof sp.campaign === 'string' && sp.campaign ? sp.campaign : slug;

  const page = await getEducationalLandingPage(slug, campaignParam);
  if (!page) notFound();

  const [testimonials, meta, products] = await Promise.all([
    getTestimonials(),
    getProductMeta(),
    getProducts(),
  ]);

  const productHref = buildProductHref(campaignParam, sp);
  // Real Shopify price (same field the PDP reads via firstVariant.price.amount)
  // — productMeta.priceSingleCHF is a stale content-fallback number, not the
  // live price. Subscribe discount mirrors PurchaseSelector.tsx's real
  // checkout mechanic (10% off, no separate subscription price in Shopify yet).
  const SUBSCRIBE_DISCOUNT_PERCENT = 10;
  const flowOneTimeMonthlyCHF = products[0]
    ? parseFloat(products[0].priceRange.minVariantPrice.amount)
    : meta.priceSingleCHF;
  const flowMemberMonthlyCHF = Math.round(flowOneTimeMonthlyCHF * (1 - SUBSCRIBE_DISCOUNT_PERCENT / 100) * 100) / 100;
  const showTestimonials = page.show.testimonials && testimonials.length > 0;

  const faqCategories = Object.fromEntries(page.faq.groups.map((g) => [g.key, g.label]));
  const faqData = Object.fromEntries(
    page.faq.groups.map((g) => [
      g.key,
      page.faq.items.filter((i) => i.category === g.key).map((i) => ({ question: i.question, answer: i.answer })),
    ]),
  );

  const articleJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: page.hero.headline,
    description: page.seoDescription,
    author: { '@type': 'Organization', name: 'Flow Health' },
    publisher: { '@type': 'Organization', name: 'Flow Health' },
  };

  return (
    <main>
      <LearnInit slug={slug} campaign={campaignParam} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }} />

      {/* Section 1 — Hero */}
      <LearnHero
        eyebrow={page.hero.eyebrow}
        headline={page.hero.headline}
        subheadline={page.hero.subheadline}
        ctaLabel={page.hero.ctaLabel}
        productHref={productHref}
        imageUrl={page.hero.imageUrl}
        imageAlt={page.hero.imageAlt}
        reassurances={page.hero.reassurances}
        trust={page.trust}
      />

      {/* Section 2 — The problem, named */}
      <section id="learn-problem" className="bg-white">
        <div className="flow-container py-12 md:py-20">
          <div className="max-w-copy">
            <h2 className="flow-h2 mb-4">{page.problem.heading}</h2>
            {page.problem.intro && (
              <p className="text-sm text-ink/80 leading-[1.7] mb-6">{page.problem.intro}</p>
            )}
          </div>

            {page.problem.systems.length > 0 && (
              <ul className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {page.problem.systems.map((sys, i) => (
                  <li key={sys.label} className="rounded-2xl border border-ink/[0.08] bg-ink/[0.02] p-4">
                    <div className="flex items-center gap-2 mb-1.5">
                      <span className="text-brand shrink-0"><SystemIcon i={i} /></span>
                      <p className="text-sm font-semibold text-ink">{sys.label}</p>
                    </div>
                    <p className="text-xs leading-relaxed text-ink/70 mb-2">{sys.importance}</p>
                    <p className="text-xs leading-relaxed text-ink/50 italic">{sys.consequence}</p>
                  </li>
                ))}
              </ul>
            )}
        </div>
      </section>

      {/* Section 3 — Ingredients behind those systems (dedicated section) */}
      {page.problem.ingredients.length > 0 && (
        <section id="learn-ingredients" className="bg-white border-t border-ink/[0.06]">
          <div className="flow-container py-12 md:py-20">
            <p className="flow-label flow-label--gradient mb-2">{page.problem.ingredientsEyebrow}</p>
            <h2 className="flow-h2 mb-4">{page.problem.ingredientsHeading}</h2>
            {page.problem.ingredientsIntro && (
              <p className="text-ink/70 mb-10">{page.problem.ingredientsIntro}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {page.problem.systems.map((sys, i) => {
                const groupIngredients = page.problem.ingredients.filter((ing) => ing.system === sys.label);
                if (groupIngredients.length === 0) return null;
                return (
                  <div key={sys.label} className="rounded-2xl border border-ink/[0.08] bg-ink/[0.02] p-4">
                    <div className="flex items-center gap-2 mb-3">
                      <span className="text-brand shrink-0"><SystemIcon i={i} /></span>
                      <p className="text-sm font-semibold text-ink">{sys.label}</p>
                    </div>
                    <ul className="divide-y divide-ink/[0.08]">
                      {groupIngredients.map((ing) => (
                        <li key={ing.name} className="py-3 first:pt-0 last:pb-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <p className="text-sm font-semibold text-ink">{ing.name.replace(/ Mushroom$/, '')}</p>
                            {ing.classification && (
                              <span className="inline-block rounded-full bg-brand/10 text-brand text-[10px] font-semibold px-2 py-0.5">
                                {ing.classification}
                              </span>
                            )}
                          </div>
                          {ing.description && (
                            <p className="mt-1 text-xs leading-snug text-ink/60">{ing.description}</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                );
              })}
            </div>
            {page.problem.ingredientsTotalCount > 0 && (
              <div className="rounded-2xl bg-gradient-to-br from-brand/15 via-brand/5 to-ink/5 p-6 mt-10 grid grid-cols-1 md:grid-cols-9 gap-6 items-start">
                <div className="md:col-span-4">
                  <p className="text-sm text-ink/70">
                    Including these, Flow contains a total of {page.problem.ingredientsTotalCount} ingredients
                    formulated to support energy, focus, mood and coordination — on the field and in everyday life.
                  </p>
                  <Link
                    href="/pages/our-product"
                    className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-brand hover:text-ink transition-colors"
                  >
                    Discover all ingredients
                    <span aria-hidden>→</span>
                  </Link>
                </div>
                <div className="md:col-span-5 md:justify-self-end">
                  <p className="flow-label flow-label--gradient mb-2">All ingredient types</p>
                  <div className="flex flex-wrap gap-2 md:grid md:grid-rows-2 md:grid-flow-col md:w-fit">
                    {page.problem.ingredientsClassificationCounts.map((c) => (
                      <span
                        key={c.classification}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white border border-ink/[0.08] text-sm px-3 py-1.5 whitespace-nowrap shrink-0"
                      >
                        <span className="text-ink/70">{c.classification}</span>
                        <span className="font-semibold text-ink">{c.count}</span>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Section 4 — The science, in your own time */}
      {page.science.posts.length > 0 && (
        <section id="learn-science" className="bg-ink/[3.1%] md:rounded-2xl md:mx-8">
          <div className="flow-container py-12 md:py-20">
            <h2 className="flow-h2 mb-10">{page.science.heading}</h2>
            <LearnScienceCards
              posts={page.science.posts.slice(0, 3).map((p) => ({
                title: p.title,
                excerpt: p.excerpt,
                href: `/pages/blog-posts/${p.slug}`,
                coverImageUrl: p.coverImageUrl,
                category: p.category,
              }))}
            />
          </div>
        </section>
      )}

      {/* Section 5 — Comparison */}
      {page.comparison.points.length > 0 && (
        <section id="learn-comparison" className="bg-white">
          <div className="flow-container py-12 md:py-20">
            <LearnComparison
              heading={page.comparison.heading}
              intro={page.comparison.intro}
              competitorName={page.comparison.competitorName}
              points={page.comparison.points}
              flowMemberMonthlyCHF={flowMemberMonthlyCHF}
              activeIngredients={meta.activeIngredients}
              totalFormulaWeightG={meta.totalFormulaWeightG}
              servingsPerBox={meta.servingsPerBox}
              productImageUrl={products[0]?.images.edges[0]?.node.url ?? ''}
              productImageAlt={products[0]?.images.edges[0]?.node.altText ?? products[0]?.title ?? 'Flow'}
              productHref={productHref}
              ctaLabel={page.hero.ctaLabel}
            />
          </div>
        </section>
      )}

      {/* Section 6 — Objection-alleviation (gated: renders nothing until real) */}
      {(showTestimonials || page.show.certification) && (
        <section id="learn-objections" className="bg-ink/[3.1%] md:rounded-2xl md:mx-8">
          <div className="flow-container py-12 md:py-20">
            {showTestimonials && (
              <div>
                <h3 className="flow-h3 mb-6">What people are saying</h3>
                <TestimonialCarousel testimonials={testimonials} />
              </div>
            )}

            {page.show.certification && (
              <div className="mt-12 rounded-2xl border border-ink/[0.08] p-6 max-w-2xl">
                <p className="text-sm font-semibold text-ink">Third-party batch tested</p>
                <p className="mt-1 text-sm text-ink/60">
                  {meta.certification || 'Certificate of analysis available on request.'}
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Section 7 — FAQ */}
      {page.faq.items.length > 0 && (
        <section id="learn-faq" className="bg-white">
          <div className="flow-container py-12 md:py-20">
            <h2 className="flow-h2 mb-10">{page.faq.heading}</h2>
            <FAQ title="" subtitle="" categories={faqCategories} faqData={faqData} initialCategory={page.faq.groups[0]?.key} />
          </div>
        </section>
      )}
    </main>
  );
}
