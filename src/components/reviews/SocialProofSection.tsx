import { db, USE_MOCK_REVIEWS } from '@/lib/reviews/supabase';
import { sortReviewsForDisplay } from '@/lib/reviews/sort';
import { getUGCPosts, type ReviewsSummary } from '@/lib/content';
import { mockUGCPosts } from '@/lib/reviews/mock-ugc';
import { ReviewsSummaryTiles } from './ReviewsSummaryTiles';
import { SocialProofCarousel } from './SocialProofCarousel';

// `summary` is passed in rather than fetched here — the homepage already
// fetches getReviewsSummary() to render this section's heading/label, so
// this avoids a duplicate Contentful call for the same singleton entry.
export async function SocialProofSection({ summary }: { summary: ReviewsSummary }) {
  const [reviews, realUgcPosts] = await Promise.all([
    db.reviews.getApprovedReviews({ limit: 9 }),
    getUGCPosts(),
  ]);

  // Real UGC (the `ugcPost` Contentful content type) always wins once any
  // exist. The local mock set only fills in for local design preview, and
  // only while both USE_MOCK_REVIEWS is on AND Contentful genuinely has
  // zero real posts yet — never in production.
  const ugcPosts = realUgcPosts.length > 0 ? realUgcPosts : USE_MOCK_REVIEWS ? mockUGCPosts : [];

  return (
    <>
      <ReviewsSummaryTiles summary={summary} />
      <SocialProofCarousel reviews={sortReviewsForDisplay(reviews)} ugcPosts={ugcPosts} />
    </>
  );
}
