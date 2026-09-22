import { db } from '@/lib/reviews/supabase';
import { sortReviewsForDisplay } from '@/lib/reviews/sort';
import { ReviewCard } from './ReviewCard';

export async function ReviewsGrid() {
  const reviews = sortReviewsForDisplay(await db.reviews.getApprovedReviews());

  if (reviews.length === 0) {
    return (
      <p className="text-sm text-[rgba(30,24,84,0.5)] text-center py-12">
        No reviews yet, check back soon.
      </p>
    );
  }

  return (
    <div className="columns-1 sm:columns-2 lg:columns-3 gap-3 sm:gap-5 space-y-3 sm:space-y-5">
      {reviews.map((review) => (
        <ReviewCard key={review.id} review={review} />
      ))}
    </div>
  );
}
