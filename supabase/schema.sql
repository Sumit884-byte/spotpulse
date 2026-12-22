-- SpotPulse schema. Run in the Supabase SQL editor.
-- The app talks to these tables server-side with the service-role key only; RLS stays on
-- with no public policies, so the anon key cannot read vendor shift logs.

-- Cache for external API responses (BestTime forecasts, weather, budget counters)
create table if not exists api_cache (
  key        text primary key,
  value      jsonb not null,
  stored_at  timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists api_cache_expires_idx on api_cache (expires_at);

-- Crowdsourced "I want food here" pins
create table if not exists diner_requests (
  id         uuid primary key default gen_random_uuid(),
  lat        double precision not null,
  lng        double precision not null,
  cuisine    text not null,
  "window"   text,
  votes      integer not null default 1,
  note       text,
  created_at timestamptz not null default now()
);
create index if not exists diner_requests_created_idx on diner_requests (created_at desc);

create or replace function upvote_request(request_id uuid)
returns integer language sql as $$
  update diner_requests set votes = votes + 1 where id = request_id returning votes;
$$;

-- Vendor end-of-shift check-ins (private; vendor_id is an anonymous device id)
create table if not exists shift_logs (
  id         text primary key,
  vendor_id  text not null,
  zone_id    text not null,
  lat        double precision not null,
  lng        double precision not null,
  date       date not null,
  dow        smallint not null,
  start_hour smallint not null,
  end_hour   smallint not null,
  tier       text not null check (tier in ('slow', 'steady', 'soldout')),
  cuisine    text,
  created_at timestamptz not null default now()
);
create index if not exists shift_logs_vendor_idx on shift_logs (vendor_id, created_at desc);

alter table api_cache      enable row level security;
alter table diner_requests enable row level security;
alter table shift_logs     enable row level security;

-- Housekeeping: purge expired cache rows and requests older than 30 days (schedule with pg_cron).
-- select cron.schedule('spotpulse-cleanup', '0 5 * * *', $$
--   delete from api_cache where expires_at < now();
--   delete from diner_requests where created_at < now() - interval '30 days';
-- $$);
