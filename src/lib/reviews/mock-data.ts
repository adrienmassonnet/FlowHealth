import type { PublicStats, ReviewRow } from './supabase';
import type { AttributeStat } from './attribute-stats';
import type { ReviewsSummary } from '@/lib/content';

// Fake data for local design work only — see USE_MOCK_REVIEWS in
// ./supabase.ts. Shaped exactly like what flow_review_public_stats /
// flow_reviews will return for real, so swapping this out later is just
// flipping an env var, not touching any display component.
//
// 5:650 + 4:230 + 3:70 + 2:25 + 1:12 = 987 reviews, weighted avg 4.50.
export const mockPublicStats: PublicStats = {
  reviewCount: 987,
  avgRating: 4.5,
  ratingCounts: [
    { stars: 5, count: 650 },
    { stars: 4, count: 230 },
    { stars: 3, count: 70 },
    { stars: 2, count: 25 },
    { stars: 1, count: 12 },
  ],
};

// Local-only preview of the homepage summary cards, before the
// `reviewsSummary` Contentful entry exists — real Contentful data always
// wins once it's published (see USE_MOCK_REVIEWS gating in src/app/page.tsx).
export const mockReviewsSummary: ReviewsSummary = {
  sectionLabel: 'Real stories',
  sectionHeading: 'What Flow customers are saying.',
  ordersCount: "20'000",
  ordersLabel: 'orders last month',
  feltBenefitsPercent: 80,
  feltBenefitsLabel: 'of respondents felt noticeable benefits',
};

export const mockAttributeStats: AttributeStat[] = [
  { key: 'energy', label: 'reported steadier energy', percent: 82 },
  { key: 'focus', label: 'reported sharper focus', percent: 78 },
  { key: 'clarity', label: 'reported clearer thinking', percent: 74 },
  { key: 'motivation', label: 'reported stronger motivation', percent: 69 },
  { key: 'mood', label: 'reported improved mood', percent: 71 },
];

export const mockReviews: ReviewRow[] = [
  {
    id: 'mock-1',
    createdAt: '2026-09-18T08:00:00.000Z',
    starRating: 5,
    reviewText: "Three weeks in and the difference is real — no more 11am crash. Steady through the whole morning, no jitters.",
    isAnonymous: false,
    firstName: 'Sarah',
    city: 'Zurich',
  },
  {
    id: 'mock-2',
    createdAt: '2026-09-14T08:00:00.000Z',
    starRating: 5,
    reviewText: "Switched from two coffees to one sachet of Flow. Sleep quality improved almost immediately, focus at work followed a week later.",
    isAnonymous: false,
    firstName: 'Marc',
    city: 'Geneva',
  },
  {
    id: 'mock-3',
    createdAt: '2026-09-09T08:00:00.000Z',
    starRating: 4,
    reviewText: "Good, consistent energy without the spike-and-crash. Taste took a couple of tries to get used to.",
    isAnonymous: false,
    firstName: 'Elena',
    city: 'Lausanne',
  },
  {
    id: 'mock-4',
    createdAt: '2026-09-02T08:00:00.000Z',
    starRating: 5,
    reviewText: "Been on Flow for two months now. My afternoons used to be a write-off — now I actually get deep work done after lunch.",
    isAnonymous: true,
    firstName: null,
    city: null,
  },
  {
    id: 'mock-5',
    createdAt: '2026-08-27T08:00:00.000Z',
    starRating: 3,
    reviewText: "It's fine — noticed calmer focus but nothing dramatic. Might need more consistent use to judge properly.",
    isAnonymous: false,
    firstName: 'Thomas',
    city: 'Bern',
  },
  {
    id: 'mock-6',
    createdAt: '2026-08-20T08:00:00.000Z',
    starRating: 5,
    reviewText: "Finally something that doesn't make me feel wired. My hands don't shake anymore during morning meetings.",
    isAnonymous: false,
    firstName: 'Nadia',
    city: 'Basel',
  },
  {
    id: 'mock-7',
    createdAt: '2026-08-13T08:00:00.000Z',
    starRating: 4,
    reviewText: "Solid daily habit now. Mood feels more even across the day, especially noticeable on high-stress days.",
    isAnonymous: false,
    firstName: 'Julien',
    city: 'Fribourg',
  },
  {
    id: 'mock-8',
    createdAt: '2026-08-05T08:00:00.000Z',
    starRating: 5,
    reviewText: "Recommended by a colleague. Was skeptical about another supplement, but the difference in sustained focus during long calls is noticeable.",
    isAnonymous: true,
    firstName: null,
    city: null,
  },
  {
    id: 'mock-9',
    createdAt: '2026-07-29T08:00:00.000Z',
    starRating: 4,
    reviewText: "Energy feels steadier, and I've cut my coffee intake in half without missing it. Would like a bigger box option.",
    isAnonymous: false,
    firstName: 'Priya',
    city: 'Lugano',
  },
  {
    id: 'mock-10',
    createdAt: '2026-07-22T08:00:00.000Z',
    starRating: 5,
    reviewText: "Genuinely surprised. Mornings used to feel rushed and foggy — now there's this quiet, steady clarity that carries through to lunch.",
    isAnonymous: false,
    firstName: 'David',
    city: 'Zug',
  },
];
