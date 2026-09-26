import { db } from '@/lib/reviews/supabase';
import { sortReviewsForDisplay } from '@/lib/reviews/sort';
import { ReviewCard } from './ReviewCard';
import { ReviewsPagination } from './ReviewsPagination';
import { ReviewsGridAnimated } from './ReviewsGridAnimated';
import { ScrollToReviewsOnPageChange } from './ScrollToReviewsOnPageChange';

const GRID_ID = 'reviews-grid';

// Safety cap on how many approved reviews we ever pull into memory to sort
// client-of-the-DB-side — generous enough to never matter at Flow's actual
// review volume, just a backstop against an unbounded query.
const MAX_REVIEWS_TO_SORT = 500;

interface ReviewsGridProps {
  rating?: number;
  // Unpaginated mode (default): fetch up to `limit` reviews, masonry layout.
  limit?: number;
  // Paginated mode: pass pageSize + basePath to render a fixed-size grid
  // (pageSize reviews per page, static container height) with Prev/Next
  // navigation. `page` is the current 1-indexed page (from ?page=).
  pageSize?: number;
  page?: number;
  basePath?: string;
}

export async function ReviewsGrid({ rating, limit, pageSize, page = 1, basePath }: ReviewsGridProps = {}) {
  if (pageSize && basePath) {
    const all = sortReviewsForDisplay(
      await db.reviews.getApprovedReviews({ rating, limit: MAX_REVIEWS_TO_SORT }),
    );
    const totalPages = Math.max(1, Math.ceil(all.length / pageSize));
    const currentPage = Math.min(Math.max(1, page), totalPages);
    const start = (currentPage - 1) * pageSize;
    const pageReviews = all.slice(start, start + pageSize);

    // Approximate per-row card height so the container's min-height scales
    // with pageSize instead of being hardcoded for one fixed page size —
    // Tailwind can't generate arbitrary-value classes from an interpolated
    // string, so the actual numbers go through CSS vars the static classes
    // reference (min-h-[var(--x)] is itself a literal class name).
    const rows = Math.ceil(pageSize / 2);
    const minHeightBase = rows * 200 + (rows - 1) * 20;
    const minHeightSm = rows * 180 + (rows - 1) * 20;

    return (
      <div>
        <ScrollToReviewsOnPageChange targetId={GRID_ID} />
        {pageReviews.length === 0 ? (
          <p
            id={GRID_ID}
            className="text-sm text-[rgba(30,24,84,0.5)] text-center py-12 scroll-mt-24"
          >
            {rating ? `No ${rating}-star reviews yet.` : 'No reviews yet, check back soon.'}
          </p>
        ) : (
          <ReviewsGridAnimated
            reviews={pageReviews}
            pageKey={`${rating ?? 'all'}-${currentPage}`}
            gridId={GRID_ID}
            minHeightBase={minHeightBase}
            minHeightSm={minHeightSm}
          />
        )}
        <ReviewsPagination basePath={basePath} page={currentPage} totalPages={totalPages} rating={rating} />
      </div>
    );
  }

  const reviews = sortReviewsForDisplay(await db.reviews.getApprovedReviews({ limit, rating }));

  if (reviews.length === 0) {
    return (
      <p className="text-sm text-[rgba(30,24,84,0.5)] text-center py-12">
        {rating ? `No ${rating}-star reviews yet.` : 'No reviews yet, check back soon.'}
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
