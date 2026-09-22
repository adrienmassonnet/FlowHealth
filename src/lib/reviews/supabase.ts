import { createClient } from '@supabase/supabase-js';

export interface PublicStats {
  reviewCount: number;
  avgRating: number | null;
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
      const client = getClient();
      if (!client) return { reviewCount: 0, avgRating: null };

      const { data, error } = await client
        .from('flow_review_public_stats')
        .select('review_count, avg_rating')
        .single();
      if (error || !data) return { reviewCount: 0, avgRating: null };

      return { reviewCount: data.review_count ?? 0, avgRating: data.avg_rating ?? null };
    },

    // Tier 2 — individual review cards, approved_for_display = true only.
    async getApprovedReviews(): Promise<ReviewRow[]> {
      const client = getClient();
      if (!client) return [];

      const { data, error } = await client
        .from('flow_reviews')
        .select('id, created_at, star_rating, review_text, is_anonymous, first_name, city')
        .eq('approved_for_display', true)
        .order('created_at', { ascending: false });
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
