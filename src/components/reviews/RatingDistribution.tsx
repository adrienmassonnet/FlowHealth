import Link from 'next/link';
import { db } from '@/lib/reviews/supabase';

// Non-interactive by default (/pages/reviews). Pass `basePath` to make each
// row a link that filters the review grid to that star rating via a
// ?rating= query param — plain server-rendered navigation, no client JS,
// so it works identically with or without hydration.
export async function RatingDistribution({
  className = '',
  basePath,
  activeRating,
}: {
  className?: string;
  basePath?: string;
  activeRating?: number;
}) {
  const { reviewCount, ratingCounts } = await db.reviews.getPublicStats();

  if (reviewCount === 0 || ratingCounts.length === 0) return null;

  return (
    <div className={`space-y-2 ${className}`}>
      {ratingCounts.map(({ stars, count }) => {
        const percent = reviewCount > 0 ? Math.round((count / reviewCount) * 100) : 0;
        const isActive = activeRating === stars;

        const row = (
          <div
            className={`flex items-center gap-3 rounded-md -mx-2 px-2 py-1 transition-colors ${
              basePath ? 'hover:bg-ink/[0.04] cursor-pointer' : ''
            } ${isActive ? 'bg-ink/[0.06]' : ''}`}
          >
            <span className={`flow-fine w-8 shrink-0 text-right ${isActive ? 'text-ink font-semibold' : 'text-ink/65'}`}>
              {stars}★
            </span>
            <div
              className="flex-1 h-2 rounded-full bg-ink/[0.08] overflow-hidden"
              role="img"
              aria-label={`${stars} star: ${count} review${count === 1 ? '' : 's'}, ${percent}%`}
            >
              <div className="h-full rounded-full bg-brand" style={{ width: `${percent}%` }} />
            </div>
            <span className="flow-fine text-ink/55 w-10 shrink-0 tabular-nums">{percent}%</span>
          </div>
        );

        if (!basePath) return <div key={stars}>{row}</div>;

        return (
          <Link
            key={stars}
            href={isActive ? basePath : `${basePath}?rating=${stars}`}
            scroll={false}
            className="block"
            aria-current={isActive ? 'true' : undefined}
          >
            {row}
          </Link>
        );
      })}
      {basePath && activeRating && (
        <Link href={basePath} scroll={false} className="flow-fine text-brand hover:underline inline-block pt-1">
          Show all ratings
        </Link>
      )}
    </div>
  );
}
