-- Flow — Post-purchase support form
-- Migration 005: operational log for rate limits, duplicate detection,
-- the W- fallback and the Gorgias "ticket closed" event.
-- Stores hashes only (never names, messages or health information):
-- the full request lives in Gorgias.

create table if not exists support_requests (
  id                uuid primary key default gen_random_uuid(),
  created_at        timestamptz not null default now(),
  submission_id     uuid not null unique,
  issue_type        text not null,
  ref               text not null,
  gorgias_ticket_id text,
  email_hash        text not null,
  ip_hash           text not null,
  order_hash        text,
  ga_client_id      text,
  status            text not null default 'open',   -- open | closed | gorgias_failed
  closed_at         timestamptz
);

create index if not exists support_requests_email_idx   on support_requests(email_hash, created_at desc);
create index if not exists support_requests_ip_idx      on support_requests(ip_hash, created_at desc);
create index if not exists support_requests_order_idx   on support_requests(order_hash, issue_type, created_at desc);
create index if not exists support_requests_ticket_idx  on support_requests(gorgias_ticket_id);
create index if not exists support_requests_closed_idx  on support_requests(closed_at);

-- Inline order-check attempts and "order not found" email throttling.
-- kind = 'check'  : one row per inline order check (result: ok | not_found | limited)
-- kind = 'notify' : one row per "order not found" email sent (max 1 per address per 24 h)
create table if not exists support_check_log (
  id          uuid primary key default gen_random_uuid(),
  created_at  timestamptz not null default now(),
  kind        text not null default 'check',
  result      text,
  ip_hash     text not null,
  email_hash  text not null,
  order_hash  text
);

create index if not exists support_check_log_ip_idx    on support_check_log(ip_hash, created_at desc);
create index if not exists support_check_log_email_idx on support_check_log(email_hash, kind, created_at desc);
create index if not exists support_check_log_order_idx on support_check_log(order_hash, created_at desc);

-- Server-only tables: no policies means no access except the service role.
alter table support_requests enable row level security;
alter table support_check_log enable row level security;

-- Supabase no longer grants Data API access to new tables in "public" automatically
-- (changed 30 October 2026). Only the server (service role) touches these tables.
grant select, insert, update, delete on public.support_requests  to service_role;
grant select, insert, update, delete on public.support_check_log to service_role;
