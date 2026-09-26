-- Flow review system
-- Migration 004: add per-star counts to flow_review_public_stats, for the
-- rating-distribution bars on the reviews page (e.g. "5★ ███ 650").

-- `create or replace view` can only append columns, not reorder/rename
-- existing ones — so the new count_* columns go at the end, not grouped
-- next to avg_rating/review_count where they'd read more naturally.
create or replace view flow_review_public_stats as
select
  count(*)::int as review_count,
  round(avg(star_rating)::numeric, 2) as avg_rating,
  round(100.0 * count(*) filter (where attr_focus) / nullif(count(*) filter (where attr_focus is not null), 0), 0) as pct_focus,
  round(100.0 * count(*) filter (where attr_energy) / nullif(count(*) filter (where attr_energy is not null), 0), 0) as pct_energy,
  round(100.0 * count(*) filter (where attr_clarity) / nullif(count(*) filter (where attr_clarity is not null), 0), 0) as pct_clarity,
  round(100.0 * count(*) filter (where attr_motivation) / nullif(count(*) filter (where attr_motivation is not null), 0), 0) as pct_motivation,
  round(100.0 * count(*) filter (where attr_mood) / nullif(count(*) filter (where attr_mood is not null), 0), 0) as pct_mood,
  count(*) filter (where star_rating = 5)::int as count_5,
  count(*) filter (where star_rating = 4)::int as count_4,
  count(*) filter (where star_rating = 3)::int as count_3,
  count(*) filter (where star_rating = 2)::int as count_2,
  count(*) filter (where star_rating = 1)::int as count_1
from flow_reviews;
