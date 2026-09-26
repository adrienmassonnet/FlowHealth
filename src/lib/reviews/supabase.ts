import { createClient } from '@supabase/supabase-js';
import { mockPublicStats, mockReviews } from './mock-data';

// Local design/dev only — never set in Vercel/production env. Lets the real
// display components (TrustBadge, ReviewsGrid, RatingDistribution,
// AttributeStats) be built and eyeballed against realistic numbers before
// any real review exists. Exported so AttributeStats (which reads the
// curated attribute-stats.ts file, not this module's queries) can switch
// the same way db.reviews.* does below.
export const USE_MOCK_REVIEWS = process.env.USE_MOCK_REVIEWS === 'true';

export interface RatingCount {
  stars: number;
  count: number;
}

export interface PublicStats {
  reviewCount: number;
  avgRating: number | null;
  ratingCounts: RatingCount[];
}

export interface ReviewRow {
  id: string;
  createdAt: string;
  starRating: number;
  reviewText: string;
  isAnonymous: boolean;
  firstName: string | null;
  city: string | null;
}

function getClient() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

export const db = {
  reviews: {
    // Tier 1 — aggregate stats, no moderation gate. Returns a zero-state if
    // Supabase isn't configured yet, or the query fails, rather than throwing.
    async getPublicStats(): Promise<PublicStats> {
      if (USE_MOCK_REVIEWS) return mockPublicStats;

      const client = getClient();
      const empty = { reviewCount: 0, avgRating: null, ratingCounts: [] };
      if (!client) return empty;

      const { data, error } = await client
        .from('flow_review_public_stats')
        .select('review_count, avg_rating, count_5, count_4, count_3, count_2, count_1')
        .single();
      if (error || !data) return empty;

      const countsByStars: Record<number, number> = {
        5: data.count_5 ?? 0,
        4: data.count_4 ?? 0,
        3: data.count_3 ?? 0,
        2: data.count_2 ?? 0,
        1: data.count_1 ?? 0,
      };

      return {
        reviewCount: data.review_count ?? 0,
        avgRating: data.avg_rating ?? null,
        ratingCounts: [5, 4, 3, 2, 1].map((stars) => ({ stars, count: countsByStars[stars] })),
      };
    },

    // Tier 2 — individual review cards, approved_for_display = true only.
    // `limit` caps how many rows come back from the query itself (not a
    // display-side slice) — use it on surfaces like the PDP that shouldn't
    // load the entire review history just to show a handful of cards.
    // `rating` filters to a single star rating (the rating-distribution
    // click-to-filter interaction).
    async getApprovedReviews(options: { limit?: number; rating?: number } = {}): Promise<ReviewRow[]> {
      const { limit, rating } = options;

      if (USE_MOCK_REVIEWS) {
        const filtered = rating ? mockReviews.filter((r) => r.starRating === rating) : mockReviews;
        return limit ? filtered.slice(0, limit) : filtered;
      }

      const client = getClient();
      if (!client) return [];

      let query = client
        .from('flow_reviews')
        .select('id, created_at, star_rating, review_text, is_anonymous, first_name, city')
        .eq('approved_for_display', true)
        .order('created_at', { ascending: false });
      if (rating) query = query.eq('star_rating', rating);
      if (limit) query = query.limit(limit);

      const { data, error } = await query;
      if (error || !data) return [];

      return data.map((row) => ({
        id: row.id,
        createdAt: row.created_at,
        starRating: row.star_rating,
        reviewText: row.review_text,
        isAnonymous: row.is_anonymous,
        firstName: row.first_name,
        city: row.city,
      }));
    },
  },
};
