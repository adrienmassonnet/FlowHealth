'use client';

import { useEffect } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { trackEvent } from '@/lib/clarity';
import { pushTrackingEvent } from '@/lib/tracking';
import { EASE, DURATION } from '@/lib/animation';

// ─── Section 0 — page-view analytics ─────────────────────────────────────────

export function LearnInit({ slug, campaign }: { slug: string; campaign: string }) {
  useEffect(() => {
    const id = setTimeout(() => window.scrollTo({ top: 0, behavior: 'instant' }), 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    trackEvent(`learn_${slug}_view`);
    pushTrackingEvent('landing_page_viewed', { slug, campaign });
  }, [slug, campaign]);

  return null;
}

// ─── Section 1 — Hero ────────────────────────────────────────────────────────

function TrustIcon({ i }: { i: number }) {
  const common = {
    width: 20,
    height: 20,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  if (i === 0)
    return (
      <svg {...common}>
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  if (i === 1)
    return (
      <svg {...common}>
        <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
        <path d="M14 9h4l4 4v4a1 1 0 0 1-1 1h-1" />
        <circle cx="7.5" cy="18.5" r="1.5" />
        <circle cx="17.5" cy="18.5" r="1.5" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M3 12a9 9 0 1 0 3-6.7" />
      <path d="M3 3v5h5" />
    </svg>
  );
}

export function LearnHero({
  eyebrow,
  headline,
  subheadline,
  ctaLabel,
  productHref,
  imageUrl,
  imageAlt,
  reassurances,
  trust,
}: {
  eyebrow: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  productHref: string;
  imageUrl: string;
  imageAlt: string;
  reassurances: string[];
  trust: { title: string; detail: string }[];
}) {
  return (
    <section className="overflow-hidden pt-0 md:pt-10 pb-4">
      <div className="mx-0 md:mx-10">
      {/* Image — full-bleed on mobile (leaving room for the scroll cue), margin + rounded corners from md up */}
      <motion.div
        initial={{ opacity: 0, scale: 0.98 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: DURATION.slow, ease: EASE.expoOut }}
        className="relative w-full h-[calc(100vh-3rem)] md:h-[80vh] min-h-[480px] rounded-none md:rounded-3xl overflow-hidden bg-gradient-to-br from-brand/8 to-ink/5"
      >
        {imageUrl && (
          <Image
            src={imageUrl}
            alt={imageAlt}
            fill
            priority
            sizes="(max-width: 1200px) 100vw, 1200px"
            className="object-cover"
          />
        )}

        {/* Text — white, semi-transparent card floating over the image */}
        <div className="absolute inset-0 flex items-end p-4 md:items-center md:p-0 md:py-10 md:pl-10 md:pr-16 lg:pr-24">
          <div className="w-full flex md:justify-end">
          <motion.div
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: DURATION.slow, ease: EASE.expoOut, delay: 0.08 }}
            className="space-y-6 max-w-[560px] rounded-3xl bg-white/80 backdrop-blur-md shadow-[0_16px_50px_rgba(30,24,84,0.18)] p-6 md:p-8"
          >
            <div className="space-y-2">
              {eyebrow && (
                <p className="text-xs tracking-[0.16em] uppercase font-semibold bg-gradient-to-r from-brand to-ink bg-clip-text text-transparent">
                  {eyebrow}
                </p>
              )}
              <h1 className="text-2xl md:text-3xl font-semibold tracking-[-0.02em] leading-tight">{headline}</h1>
            </div>

            <div className="space-y-3">
              {subheadline && (
                <p className="text-sm text-ink leading-[1.55]">{subheadline}</p>
              )}
              {reassurances.length > 0 && (
                <ul className="space-y-1.5">
                  {reassurances.map((item) => (
                    <li key={item} className="flex items-start gap-2 text-sm text-ink">
                      <span className="text-brand mt-0.5 shrink-0">✓</span>
                      {item}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-1">
              <Link
                href={productHref}
                onClick={() => {
                  trackEvent('learn_hero_cta');
                  pushTrackingEvent('landing_page_cta_click', { location: 'hero' });
                }}
                className="btn-cta w-full sm:w-auto flex items-center justify-center rounded-full text-white px-8 py-3"
              >
                <span className="text-xs font-semibold tracking-[0.1em] uppercase">{ctaLabel}</span>
              </Link>
            </div>

            {trust.length > 0 && (
              <div className="grid grid-cols-3 gap-2 sm:gap-3 pt-4 border-t border-ink/[0.08]">
                {trust.map((t, i) => (
                  <div key={t.title} className="flex flex-col gap-1.5">
                    <span className="inline-flex items-center gap-2 text-brand">
                      <TrustIcon i={i} />
                      <span className="text-xs font-semibold tracking-[0.02em] text-ink">{t.title}</span>
                    </span>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
          </div>
        </div>
      </motion.div>

      {/* Scroll cue — signals there's more content below the fold */}
      <div className="flex justify-center pt-4">
        <a
          href="#learn-problem"
          onClick={() => trackEvent('learn_hero_learn_more')}
          className="text-xs tracking-[0.1em] uppercase text-ink/50 hover:text-ink transition-colors"
        >
          Learn more ↓
        </a>
      </div>
      </div>
    </section>
  );
}

// ─── Section 3 — Science preview cards ───────────────────────────────────────

type SciencePost = {
  title: string;
  excerpt: string;
  href: string;
  coverImageUrl: string;
  category: string;
};

export function LearnScienceCards({ posts }: { posts: SciencePost[] }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
      {posts.map((post, i) => (
        <motion.div
          key={post.href}
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-8% 0px' }}
          transition={{ duration: DURATION.base, delay: i * 0.08, ease: EASE.expoOut }}
        >
          <Link
            href={post.href}
            onClick={() => {
              trackEvent('learn_science_card');
              pushTrackingEvent('landing_page_blog_card_click', { href: post.href });
            }}
            className="group flex items-stretch gap-4 rounded-2xl overflow-hidden border border-ink/[0.08] bg-white h-full shadow-[0_4px_20px_rgba(30,24,84,0.06)] transition-shadow duration-500 hover:shadow-[0_10px_36px_rgba(30,24,84,0.12)]"
          >
            {post.coverImageUrl && (
              <div className="relative w-24 shrink-0 overflow-hidden">
                <Image
                  src={post.coverImageUrl}
                  alt={post.title}
                  fill
                  sizes="96px"
                  className="object-cover transition-transform duration-700 group-hover:scale-[1.04]"
                />
              </div>
            )}
            <div className="py-4 pr-4 space-y-1">
              {post.category && (
                <p className="text-micro tracking-[0.12em] uppercase text-ink/35 font-semibold">{post.category}</p>
              )}
              <h3 className="text-base font-semibold leading-snug tracking-[-0.01em] text-ink">{post.title}</h3>
            </div>
          </Link>
        </motion.div>
      ))}
    </div>
  );
}

// ─── Section 4 — Comparison ──────────────────────────────────────────────────

export function LearnComparison({
  heading,
  intro,
  competitorName,
  points,
  flowMemberMonthlyCHF,
  activeIngredients,
  totalFormulaWeightG,
  servingsPerBox,
  productImageUrl,
  productImageAlt,
  productHref,
  ctaLabel,
}: {
  heading: string;
  intro: string;
  competitorName: string;
  points: { flow: string; alternative: string }[];
  flowMemberMonthlyCHF: number;
  activeIngredients: number;
  totalFormulaWeightG: number;
  servingsPerBox: number;
  productImageUrl: string;
  productImageAlt: string;
  productHref: string;
  ctaLabel: string;
}) {
  const specs = [
    { value: String(activeIngredients), label: 'Active ingredients' },
    { value: `${totalFormulaWeightG}g`, label: 'Per serving' },
    { value: String(servingsPerBox), label: 'Sachets per box' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-8% 0px' }}
      transition={{ duration: DURATION.slow, ease: EASE.inOut }}
      onViewportEnter={() => pushTrackingEvent('landing_page_comparison_view')}
    >
      <h2 className="flow-h2 mb-8">{heading}</h2>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-14 items-start">
        {/* Part 1 — Introducing Flow: what it is, what's in it, what it costs */}
        <div>
          {productImageUrl && (
            <div className="relative w-full aspect-[4/2.55] rounded-2xl overflow-hidden mb-5">
              <Image src={productImageUrl} alt={productImageAlt} fill className="object-cover" sizes="(max-width: 768px) 100vw, 50vw" />
            </div>
          )}
          {intro && <p className="text-sm text-ink/70 leading-relaxed mb-5">{intro}</p>}

          <div className="grid grid-cols-3 gap-1.5 mb-6">
            {specs.map((spec, i) => (
              <div key={i} className="rounded-lg border border-ink/[0.08] bg-ink/[0.02] px-2 py-2">
                <p className="text-xs font-semibold tracking-[-0.01em] text-ink leading-tight">{spec.value}</p>
                <p className="text-[9px] tracking-[0.06em] uppercase text-ink/50 mt-0.5 leading-tight">{spec.label}</p>
              </div>
            ))}
          </div>

          <Link
            href={productHref}
            onClick={() => {
              trackEvent('learn_comparison_cta');
              pushTrackingEvent('landing_page_cta_click', { location: 'comparison' });
            }}
            className="btn-cta mt-5 w-full sm:w-auto flex items-center justify-center gap-2 rounded-full text-white px-8 py-3"
          >
            <span className="text-xs font-semibold tracking-[0.1em] uppercase">{ctaLabel}</span>
            {flowMemberMonthlyCHF > 0 && (
              <span className="text-xs font-semibold tracking-[0.1em] uppercase">— From CHF {flowMemberMonthlyCHF.toFixed(2)}</span>
            )}
          </Link>
        </div>

        {/* Part 2 — What Flow does differently vs. the alternative, for this angle */}
        <div>
          <div className="md:flex md:justify-end">
            <p className="flow-label flow-label--gradient mb-5 md:w-full">What sets Flow apart</p>
          </div>
          <div className="md:flex md:justify-end">
            <table className="w-full md:min-w-[420px] border-collapse text-sm table-fixed">
              <thead>
                <tr className="border-b border-ink/[0.12]">
                  <th className="text-left py-3 pr-2 md:pr-4 font-semibold text-ink w-1/2">Flow</th>
                  <th className="text-left py-3 pl-2 md:pl-4 font-medium text-ink/50 w-1/2">{competitorName}</th>
                </tr>
              </thead>
              <tbody>
                {points.map((point) => (
                  <tr key={point.flow} className="border-b border-ink/[0.07] align-top">
                    <td className="py-3 pr-2 md:pr-4 text-ink font-medium break-words">{point.flow}</td>
                    <td className="py-3 pl-2 md:pl-4 text-ink/45 break-words">{point.alternative || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
