-- DEZN AI: one row per answered request, used for the per-visitor and daily caps.
-- Written only by the dezn-ai edge function with the service role key; nothing
-- in the browser can read or write it (RLS on, no policies).
create table if not exists public.dezn_ai_usage (
  id bigint generated always as identity primary key,
  visitor text not null,
  ip_hash text,
  day date not null,
  kind text not null check (kind in ('chat', 'image')),
  provider text,
  created_at timestamptz not null default now()
);

create index if not exists dezn_ai_usage_day_kind_idx on public.dezn_ai_usage (day, kind);
create index if not exists dezn_ai_usage_visitor_day_idx on public.dezn_ai_usage (visitor, day);

alter table public.dezn_ai_usage enable row level security;

-- keep the table from growing without bound
create or replace function public.dezn_ai_usage_trim() returns void
language sql as $$
  delete from public.dezn_ai_usage where created_at < now() - interval '30 days';
$$;
