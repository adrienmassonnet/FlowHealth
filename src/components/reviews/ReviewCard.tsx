import type { ReviewRow } from '@/lib/reviews/supabase';
import { timeAgo, displayName } from '@/lib/reviews/format';
import { Stars } from './Star';
import { ClampedQuote } from './ClampedQuote';

export function ReviewCard({ review, clamp = false }: { review: ReviewRow; clamp?: boolean }) {
  const city = review.isAnonymous ? null : review.city;

  return (
    <div
      // flex + gap (not space-y) throughout, so `mt-auto` on the last
      // paragraph reliably pins date/place to the bottom in clamp mode —
      // space-y's own margin-top rule was overriding mt-auto before.
      className={`bg-white/70 backdrop-blur-xl rounded-2xl border border-border-light shadow-elevated px-5 py-5 md:px-7 md:py-7 flex flex-col gap-3 md:gap-4 ${
        clamp ? 'h-full' : 'break-inside-avoid'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <Stars rating={review.starRating} size={16} />
        <p className="flow-fine font-semibold text-ink tracking-[-0.01em]">{displayName(review)}</p>
      </div>
      {/* clamp: fixed 4-line height by default (keeps the paginated grid's
          row heights consistent), with a Read more toggle that only shows
          up when the text actually overflows those 4 lines. */}
      {clamp ? (
        <ClampedQuote text={review.reviewText} />
      ) : (
        <blockquote className="flow-body text-ink/75 font-medium">&ldquo;{review.reviewText}&rdquo;</blockquote>
      )}
      <p className={`flow-fine text-ink/45 ${clamp ? 'mt-auto' : ''}`}>
        {city ? `${city} · ${timeAgo(review.createdAt)}` : timeAgo(review.createdAt)}
      </p>
    </div>
  );
}
