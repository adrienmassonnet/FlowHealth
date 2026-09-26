import type { ReviewRow } from './supabase';

// Reviewer-display logic, per the review system brief:
//   name found, not anonymous   -> name shown
//   no name found, not anonymous -> "Verified Flow customer"
//   ticked anonymous             -> "Verified Flow customer" (name
//                                    suppressed regardless of what Shopify
//                                    returned)
export function displayName(review: ReviewRow): string {
  if (review.isAnonymous || !review.firstName) return 'Verified Flow customer';
  return review.firstName;
}

// Small hand-rolled relative-time formatter — no need for a date library
// for "3 weeks ago"-style review timestamps.
export function timeAgo(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays <= 0) return 'today';
  if (diffDays === 1) return '1 day ago';
  if (diffDays < 7) return `${diffDays} days ago`;

  const diffWeeks = Math.floor(diffDays / 7);
  if (diffWeeks === 1) return '1 week ago';
  if (diffWeeks < 5) return `${diffWeeks} weeks ago`;

  const diffMonths = Math.floor(diffDays / 30);
  if (diffMonths === 1) return '1 month ago';
  if (diffMonths < 12) return `${diffMonths} months ago`;

  const diffYears = Math.floor(diffDays / 365);
  return diffYears === 1 ? '1 year ago' : `${diffYears} years ago`;
}
