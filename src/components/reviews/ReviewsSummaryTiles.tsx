import { db } from '@/lib/reviews/supabase';
import type { ReviewsSummary } from '@/lib/content';

// Three small, single-line stat cards above the carousel — not a detailed
// breakdown, just a quick "trust at a glance" strip. Rating stays live from
// Supabase (never editor-overridable, see getReviewsSummary in
// src/lib/content.ts); orders + felt-benefits are Contentful-managed.
export async function ReviewsSummaryTiles({ summary }: { summary: ReviewsSummary }) {
  const { avgRating, reviewCount } = await db.reviews.getPublicStats();

  const stats = [
    avgRating !== null
      ? { value: `${avgRating.toFixed(1)}★`, label: `average rating from ${reviewCount.toLocaleString()} reviews` }
      : { value: null, label: 'Be the first to review Flow' },
    summary.ordersCount ? { value: summary.ordersCount, label: summary.ordersLabel } : null,
    summary.feltBenefitsPercent > 0
      ? { value: `${summary.feltBenefitsPercent}%`, label: summary.feltBenefitsLabel }
      : null,
  ].filter((s): s is { value: string | null; label: string } => s !== null);

  return (
    <div className="flex flex-col sm:flex-row sm:justify-center gap-3 mb-10">
      {stats.map((stat, i) => (
        <div
          key={i}
          className="bg-white rounded-xl border border-border-subtle px-5 py-4 text-center w-full sm:w-44"
        >
          {stat.value && <p className="text-xl font-semibold tracking-[-0.02em] text-ink">{stat.value}</p>}
          <p className="flow-fine text-ink/60 leading-snug mt-1">{stat.label}</p>
        </div>
      ))}
    </div>
  );
}
