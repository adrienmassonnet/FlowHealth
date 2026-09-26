import { db } from '@/lib/reviews/supabase';
import { RatingDistribution } from './RatingDistribution';
import { AttributeStats } from './AttributeStats';
import { FractionalStars } from './Star';

// Horizontal summary row above the reviews grid: overall rating (a plain
// average of every submitted rating — see src/lib/reviews/sort.ts for why
// recency is applied to display order, not this number), an interactive
// rating breakdown (click a row to filter the grid via ?rating=), and the
// curated felt-improvement percentages, side by side. On mobile the whole
// thing becomes one bordered card instead of three loose stacked blocks.
export async function ReviewsSummaryPanel({ basePath, activeRating }: { basePath: string; activeRating?: number }) {
  const { reviewCount, avgRating } = await db.reviews.getPublicStats();

  if (reviewCount === 0 || avgRating === null) {
    return <p className="flow-body text-ink/55">Be the first to review Flow.</p>;
  }

  return (
    <div className="p-5 rounded-2xl bg-ink/[3.1%] border border-border-subtle sm:p-0 sm:bg-transparent sm:border-0 sm:rounded-none">
      <div className="flex flex-col sm:flex-row sm:items-start gap-5 sm:gap-12">
        {/* Rating + distribution share a row even on mobile (sm:contents lets
            them become direct items of the outer sm:flex-row instead of a
            nested box, so the desktop layout is unaffected). */}
        <div className="flex flex-row items-start gap-4 sm:contents">
          <div className="space-y-2 shrink-0 flex flex-col items-center text-center sm:items-start sm:text-left">
            <p className="text-6xl font-semibold tracking-[-0.03em] text-ink">{avgRating.toFixed(1)}</p>
            <FractionalStars rating={avgRating} size={22} />
            <p className="flow-fine text-ink/55">
              Based on {reviewCount.toLocaleString()} review{reviewCount === 1 ? '' : 's'}
            </p>
          </div>

          <div className="flex-1 min-w-0 sm:w-64 sm:flex-none sm:pl-8 sm:border-l sm:border-border-subtle">
            <RatingDistribution basePath={basePath} activeRating={activeRating} />
          </div>
        </div>

        {/* Reported benefits: full-width below on mobile (inside the same
            card, separated by a divider for cohesion), joins the row at sm+. */}
        <div className="pt-5 mt-1 border-t border-border-subtle sm:pt-0 sm:mt-0 sm:border-t-0 w-full sm:flex-1 sm:pl-8 sm:border-l sm:border-border-subtle space-y-3">
          <p className="flow-fine font-semibold text-ink uppercase tracking-[0.08em]">Reported benefits</p>
          <AttributeStats variant="compact" />
        </div>
      </div>
    </div>
  );
}
