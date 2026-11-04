-- No readings or kWh totals are persisted here. Tokens and delivery metadata
-- are server-only. Registration is opt-in per device and authenticated session.
create table public.daily_usage_subscriptions (
  id uuid primary key default gen_random_uuid(),
  push_token text not null unique check (length(push_token) between 20 and 250),
  user_id uuid not null references auth.users(id) on delete cascade,
  session_id uuid not null references auth.sessions(id) on delete cascade,
  household_id uuid not null references public.households(id) on delete cascade,
  meter_id text not null check (meter_id ~ '^[0-9]{18}$'),
  authorization_id text not null,
  enabled boolean not null default true,
  last_date date,
  checked_at timestamptz not null default 'epoch',
  created_at timestamptz not null default now()
);
create table public.daily_usage_deliveries (
  subscription_id uuid not null references public.daily_usage_subscriptions(id) on delete cascade,
  usage_date date not null,
  ticket_id text,
  status text not null default 'claimed' check (status in ('claimed','accepted','delivered','failed')),
  created_at timestamptz not null default now(),
  primary key (subscription_id, usage_date)
);
alter table public.daily_usage_subscriptions enable row level security;
alter table public.daily_usage_deliveries enable row level security;
revoke all on public.daily_usage_subscriptions, public.daily_usage_deliveries from public, anon, authenticated;
grant all on public.daily_usage_subscriptions, public.daily_usage_deliveries to service_role;
create index daily_usage_poll_order on public.daily_usage_subscriptions(checked_at) where enabled;

-- Recheck membership, live login session and the same provider grant atomically
-- immediately before reserving a send. Overlapping cron runs cannot claim twice.
create function public.claim_daily_usage(p_subscription uuid, p_date date)
returns boolean language plpgsql security definer set search_path = '' as $$
declare s public.daily_usage_subscriptions;
begin
  select * into s from public.daily_usage_subscriptions where id = p_subscription for update;
  if not found or p_date is null or not s.enabled or (s.last_date is not null and s.last_date >= p_date)
    or p_date >= (now() at time zone 'Europe/Copenhagen')::date
    or not exists(select 1 from auth.sessions a where a.id=s.session_id and a.user_id=s.user_id and (a.not_after is null or a.not_after > now()))
    or not exists(select 1 from public.household_members m where m.household_id=s.household_id and m.user_id=s.user_id)
    or not exists(select 1 from public.eloverblik_third_party_connections c where c.household_id=s.household_id and c.authorization_id=s.authorization_id)
  then return false; end if;
  insert into public.daily_usage_deliveries(subscription_id, usage_date) values(s.id,p_date) on conflict do nothing;
  if not found then return false; end if;
  update public.daily_usage_subscriptions set last_date=p_date where id=s.id;
  return true;
end;
$$;
revoke all on function public.claim_daily_usage(uuid,date) from public, anon, authenticated;
grant execute on function public.claim_daily_usage(uuid,date) to service_role;
