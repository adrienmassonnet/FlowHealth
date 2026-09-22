import type { ReviewRow } from '@/lib/reviews/supabase';

// Reviewer-display logic, per the review system brief:
//   name found, not anonymous   -> "Sarah, Zurich"
//   no name found, not anonymous -> "Verified Flow customer"
//   ticked anonymous             -> "Verified Flow customer" (name suppressed
//                                    regardless of what Shopify returned)
function attributionLabel(review: ReviewRow): string {
  if (review.isAnonymous || !review.firstName) return 'Verified Flow customer';
  return review.city ? `${review.firstName}, ${review.city}` : review.firstName;
}

function Stars({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <svg key={i} width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path
            d="M6 1L7.4 4.3L11 4.7L8.5 7.1L9.2 11L6 9.2L2.8 11L3.5 7.1L1 4.7L4.6 4.3L6 1Z"
            fill="var(--color-ink)"
            fillOpacity={i < rating ? 0.75 : 0.15}
          />
        </svg>
      ))}
    </div>
  );
}

export function ReviewCard({ review }: { review: ReviewRow }) {
  return (
    <div className="break-inside-avoid bg-white/70 backdrop-blur-xl rounded-2xl border border-border-light shadow-elevated px-5 py-5 space-y-3 md:px-7 md:py-7 md:space-y-4">
      <Stars rating={review.starRating} />
      <blockquote className="flow-body text-ink/75 font-medium">
        &ldquo;{review.reviewText}&rdquo;
      </blockquote>
      <div className="flex items-center gap-3 pt-1">
        <span className="block w-4 h-px bg-ink/15 shrink-0" />
        <p className="flow-fine font-semibold text-ink tracking-[-0.01em]">
          {attributionLabel(review)}
        </p>
      </div>
    </div>
  );
}
