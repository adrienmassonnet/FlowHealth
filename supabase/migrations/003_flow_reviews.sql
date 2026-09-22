-- Flow review system
-- Migration 003: flow_reviews table, moderation trigger, public stat views
-- Run this in Supabase SQL editor or via supabase db push

-- ── flow_reviews ─────────────────────────────────────────────────────────────
create table if not exists flow_reviews (
  id                 uuid primary key default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  email              text not null,
  order_id           text,
  days_since_order   integer,
  star_rating        integer not null check (star_rating between 1 and 5),
  review_text        text,
  is_anonymous       boolean not null default false,
  first_name         text,
  city               text,
  attr_focus         boolean,
  attr_energy        boolean,
  attr_clarity       boolean,
  attr_motivation    boolean,
  attr_mood          boolean,
  approved_for_display boolean not null default false
);

create index if not exists flow_reviews_approved_idx on flow_reviews(approved_for_display);
create index if not exists flow_reviews_created_at_idx on flow_reviews(created_at desc);

alter table flow_reviews enable row level security;
-- No public policies: all reads/writes happen server-side with the service
-- role key (Next.js server components + the webhook Edge Function), same
-- posture as the ritual tables in 001_ritual_schema.sql.

-- ── moderation rule (confirmed final) ───────────────────────────────────────
-- A review auto-publishes when star_rating >= 4 AND review text is present.
-- Anything below that, or star-only submissions, stays out of the public
-- queue until a human flips approved_for_display in flow_reviews_pending_moderation.
create or replace function flow_reviews_set_approval()
returns trigger language plpgsql as $$
begin
  new.approved_for_display := new.star_rating >= 4
    and new.review_text is not null
    and length(trim(new.review_text)) > 0;
  return new;
end;
$$;

create trigger flow_reviews_set_approval
  before insert or update of star_rating, review_text on flow_reviews
  for each row execute function flow_reviews_set_approval();

-- ── flow_review_public_stats ────────────────────────────────────────────────
-- Tier 1 aggregate stats. Numbers only, no moderation gate — safe to show
-- and safe to push to the Klaviyo catalog item as-is. The attribute
-- percentages here are for Adrien's own reference when curating the
-- Our-Product-page numbers; the website does not query them live.
create or replace view flow_review_public_stats as
select
  count(*)::int as review_count,
  round(avg(star_rating)::numeric, 2) as avg_rating,
  round(100.0 * count(*) filter (where attr_focus) / nullif(count(*) filter (where attr_focus is not null), 0), 0) as pct_focus,
  round(100.0 * count(*) filter (where attr_energy) / nullif(count(*) filter (where attr_energy is not null), 0), 0) as pct_energy,
  round(100.0 * count(*) filter (where attr_clarity) / nullif(count(*) filter (where attr_clarity is not null), 0), 0) as pct_clarity,
  round(100.0 * count(*) filter (where attr_motivation) / nullif(count(*) filter (where attr_motivation is not null), 0), 0) as pct_motivation,
  round(100.0 * count(*) filter (where attr_mood) / nullif(count(*) filter (where attr_mood is not null), 0), 0) as pct_mood
from flow_reviews;

-- ── flow_reviews_pending_moderation ─────────────────────────────────────────
-- Adrien reviews these personally in the Supabase Table Editor. Star-only
-- submissions (no review_text) never need moderation — they only ever feed
-- Tier 1 and are excluded here.
create or replace view flow_reviews_pending_moderation as
select
  id, created_at, email, order_id, star_rating, review_text, is_anonymous,
  first_name, city, attr_focus, attr_energy, attr_clarity, attr_motivation, attr_mood
from flow_reviews
where review_text is not null
  and length(trim(review_text)) > 0
  and approved_for_display = false
order by created_at asc;
