import { db } from '@/lib/reviews/supabase';

// Tier 1 — always-current aggregate badge, e.g. "4.8★ from 214 reviews".
// The Klaviyo catalog item is currently seeded at zero, so a zero review
// count renders a neutral placeholder rather than a fake "0 reviews" stat.
//
// `tone="dark"` for placement over a dark/photo hero (e.g. homepage) —
// `tone="light"` (default) for a normal white/light-ink background.
export async function TrustBadge({
  className = '',
  tone = 'light',
}: {
  className?: string;
  tone?: 'light' | 'dark';
}) {
  const { reviewCount, avgRating } = await db.reviews.getPublicStats();

  const mutedText = tone === 'dark' ? 'text-white/70' : 'text-ink/55';
  const bodyText = tone === 'dark' ? 'text-white/85' : 'text-ink/75';
  const emphasisText = tone === 'dark' ? 'text-white' : 'text-ink';

  if (reviewCount === 0 || avgRating === null) {
    return <p className={`flow-fine ${mutedText} ${className}`}>Be the first to review Flow</p>;
  }

  return (
    <p className={`flow-fine ${bodyText} ${className}`}>
      <span className={`font-semibold ${emphasisText}`}>{avgRating.toFixed(1)}★</span> from{' '}
      {reviewCount.toLocaleString()} review{reviewCount === 1 ? '' : 's'}
    </p>
  );
}
