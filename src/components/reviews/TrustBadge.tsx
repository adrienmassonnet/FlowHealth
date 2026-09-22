import { db } from '@/lib/reviews/supabase';

// Tier 1 — always-current aggregate badge, e.g. "4.8★ from 214 reviews".
// The Klaviyo catalog item is currently seeded at zero, so a zero review
// count renders a neutral placeholder rather than a fake "0 reviews" stat.
export async function TrustBadge({ className = '' }: { className?: string }) {
  const { reviewCount, avgRating } = await db.reviews.getPublicStats();

  if (reviewCount === 0 || avgRating === null) {
    return (
      <p className={`flow-fine text-ink/55 ${className}`}>Be the first to review Flow</p>
    );
  }

  return (
    <p className={`flow-fine text-ink/75 ${className}`}>
      <span className="font-semibold text-ink">{avgRating.toFixed(1)}★</span> from{' '}
      {reviewCount.toLocaleString()} review{reviewCount === 1 ? '' : 's'}
    </p>
  );
}
