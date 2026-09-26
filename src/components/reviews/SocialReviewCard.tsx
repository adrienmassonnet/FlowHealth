import type { ReviewRow } from '@/lib/reviews/supabase';
import { displayName, timeAgo } from '@/lib/reviews/format';
import { Stars } from './Star';
import { PhoneCard } from './PhoneCard';

// A text review, restyled to sit in the same phone-shaped frame as a UGC
// photo post (SocialUGCCard) — no photo of its own, so the "screen" is a
// plain brand-gradient background instead of an image.
export function SocialReviewCard({ review }: { review: ReviewRow }) {
  return (
    <PhoneCard className="bg-gradient-to-br from-brand to-ink flex flex-col justify-between p-6">
      <Stars rating={review.starRating} size={16} />
      <blockquote className="text-white text-lg font-medium leading-snug line-clamp-6">
        &ldquo;{review.reviewText}&rdquo;
      </blockquote>
      <div>
        <p className="text-sm font-semibold text-white">{displayName(review)}</p>
        <p className="text-xs text-white/60 mt-0.5">{timeAgo(review.createdAt)}</p>
      </div>
    </PhoneCard>
  );
}
