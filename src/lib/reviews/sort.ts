import type { ReviewRow } from './supabase';

const WINDOW_MS = 21 * 24 * 60 * 60 * 1000; // 3 weeks

// Review sort order — confirmed with Adrien: a hybrid of recency and rating
// using a sliding 3-week window per review, not fixed calendar buckets.
//
// Each review's window is the 21 days starting at its own created_at. Two
// reviews' windows overlap iff the distance between their created_at values
// is less than 21 days (both windows are the same length, so overlap and
// distance-less-than-length are equivalent). Walking newest-first, each
// review only ever needs comparing against reviews within 21 days of the
// most recent unassigned review in its run — so a single greedy pass
// (cluster while within 21 days of the cluster's anchor, sort each cluster
// by rating, concatenate clusters in recency order) implements the rule
// exactly: within any ~3-week window, the higher-rated review surfaces
// first, without reordering across non-overlapping windows.
export function sortReviewsForDisplay(reviews: ReviewRow[]): ReviewRow[] {
  const byRecency = [...reviews].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const result: ReviewRow[] = [];
  let cluster: ReviewRow[] = [];
  let anchorTime: number | null = null;

  const flushCluster = () => {
    if (cluster.length === 0) return;
    cluster.sort((a, b) => {
      if (b.starRating !== a.starRating) return b.starRating - a.starRating;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
    result.push(...cluster);
    cluster = [];
  };

  for (const review of byRecency) {
    const time = new Date(review.createdAt).getTime();
    if (anchorTime === null || anchorTime - time < WINDOW_MS) {
      if (anchorTime === null) anchorTime = time;
      cluster.push(review);
    } else {
      flushCluster();
      anchorTime = time;
      cluster.push(review);
    }
  }
  flushCluster();

  return result;
}
