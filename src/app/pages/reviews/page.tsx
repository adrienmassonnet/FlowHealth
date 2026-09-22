import type { Metadata } from 'next';
import Link from 'next/link';
import { getFirstProductHandle } from '@/lib/shopify';
import { db } from '@/lib/reviews/supabase';
import { ReviewsGrid } from '@/components/reviews/ReviewsGrid';

export const metadata: Metadata = {
  title: 'Reviews',
  description: 'See what Flow customers say about their experience with Flow.',
};

export default async function ReviewsPage() {
  const [{ reviewCount, avgRating }, productHandle] = await Promise.all([
    db.reviews.getPublicStats(),
    getFirstProductHandle(),
  ]);

  const stats = [
    { value: avgRating !== null ? avgRating.toFixed(1) : '—', label: 'Average rating' },
    { value: reviewCount > 0 ? reviewCount.toLocaleString() : '—', label: 'Verified reviews' },
  ];

  return (
    <main>
      {/* Hero */}
      <section className="bg-white border-b border-ink/[12.5%]">
        <div className="flow-container pt-12 pb-10 md:pt-20 md:pb-24">
          <div className="max-w-2xl">
            <p className="text-xs tracking-[0.16em] uppercase font-semibold bg-gradient-to-r from-brand to-ink bg-clip-text text-transparent mb-4">
              Reviews
            </p>
            <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-semibold tracking-[-0.03em] leading-[1.0] mb-3 md:mb-5">
              What people say<br />about Flow
            </h1>
            <p className="text-sm text-[rgba(30,24,84,0.75)] leading-[1.7] max-w-md">
              Real experiences from people who made Flow part of their daily routine.
            </p>
          </div>
        </div>
      </section>

      {/* Stats bar */}
      <section className="bg-ink/[3.9%] border-b border-ink/[12.5%]">
        <div className="flow-container py-5 md:py-10">
          <div className="grid grid-cols-2 gap-3 sm:gap-6 md:gap-0 md:flex md:items-center md:divide-x md:divide-ink/[12.5%]">
            {stats.map((s) => (
              <div key={s.label} className="md:px-10 first:pl-0 last:pr-0 text-center md:text-left">
                <p className="text-2xl md:text-3xl font-semibold tracking-[-0.03em] text-ink">{s.value}</p>
                <p className="text-xs text-[rgba(30,24,84,0.55)] mt-1 tracking-[0.04em]">{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Reviews grid */}
      <section className="bg-ink/[3.1%]">
        <div className="flow-container py-8 md:px-6 md:py-20">
          <ReviewsGrid />
        </div>
      </section>

      {/* CTA */}
      <section className="bg-ink">
        <div className="flow-container py-16 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="text-xs tracking-[0.16em] uppercase text-white/40 font-medium mb-3">
              Ready to experience it yourself?
            </p>
            <p className="text-2xl md:text-3xl font-semibold tracking-[-0.02em] text-white max-w-lg leading-snug">
              Join the people who made Flow part of their morning.
            </p>
          </div>
          <Link
            href={`/products/${productHandle ?? 'flow'}`}
            className="shrink-0 inline-flex items-center gap-2 bg-white text-ink text-xs tracking-[0.1em] uppercase font-semibold px-7 py-4 rounded-full hover:bg-[rgb(30,24,84)] hover:text-white transition-colors"
          >
            Get Flow
          </Link>
        </div>
      </section>
    </main>
  );
}
