-- Daily Incentives System for CoinHero
-- Run this in your Supabase SQL Editor

-- ============================================
-- 1. Create daily_incentives table
-- ============================================

create table if not exists public.daily_incentives (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  incentive_type text not null check (incentive_type in ('reading', 'workout', 'healthy_eating', 'meditation', 'reflection')),
  completed_at timestamptz not null default now(),
  date date not null default current_date,
  created_at timestamptz not null default now()
);

-- Unique constraint: one completion per incentive type per user per day
create unique index if not exists idx_daily_incentives_unique 
  on public.daily_incentives(user_id, incentive_type, date);

-- Indexes for performance
create index if not exists idx_daily_incentives_user_date on public.daily_incentives(user_id, date desc);
create index if not exists idx_daily_incentives_date on public.daily_incentives(date desc);

-- Enable RLS
alter table public.daily_incentives enable row level security;

-- RLS Policies
create policy "Users can view their own incentives"
  on public.daily_incentives
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own incentives"
  on public.daily_incentives
  for insert
  with check (auth.uid() = user_id);

create policy "Users can delete their own incentives"
  on public.daily_incentives
  for delete
  using (auth.uid() = user_id);

-- ============================================
-- 2. RPC Function: mark_incentive_complete
-- ============================================

create or replace function public.mark_incentive_complete(
  p_incentive_type text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := current_date;
  v_completed_count integer;
  v_next_rate integer;
  v_already_exists boolean;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_incentive_type not in ('reading', 'workout', 'healthy_eating', 'meditation', 'reflection') then
    raise exception 'Invalid incentive type: %', p_incentive_type;
  end if;

  -- Check if already completed today
  select exists(
    select 1 from public.daily_incentives
    where user_id = v_user_id 
      and incentive_type = p_incentive_type 
      and date = v_today
  ) into v_already_exists;

  if v_already_exists then
    raise exception 'Incentive already completed today';
  end if;

  -- Mark as complete
  insert into public.daily_incentives (user_id, incentive_type, date)
  values (v_user_id, p_incentive_type, v_today);

  -- Count today's completions
  select count(*) into v_completed_count
  from public.daily_incentives
  where user_id = v_user_id and date = v_today;

  -- Calculate next day's rate (base 1 + completed count)
  v_next_rate := 1 + v_completed_count;

  return jsonb_build_object(
    'success', true,
    'completed_today', v_completed_count,
    'next_day_rate', v_next_rate
  );
end;
$$;

grant execute on function public.mark_incentive_complete(text) to authenticated;

-- ============================================
-- 3. RPC Function: unmark_incentive_complete
-- ============================================

create or replace function public.unmark_incentive_complete(
  p_incentive_type text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := current_date;
  v_completed_count integer;
  v_next_rate integer;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Delete the completion
  delete from public.daily_incentives
  where user_id = v_user_id 
    and incentive_type = p_incentive_type 
    and date = v_today;

  -- Count remaining completions today
  select count(*) into v_completed_count
  from public.daily_incentives
  where user_id = v_user_id and date = v_today;

  -- Calculate next day's rate
  v_next_rate := 1 + v_completed_count;

  return jsonb_build_object(
    'success', true,
    'completed_today', v_completed_count,
    'next_day_rate', v_next_rate
  );
end;
$$;

grant execute on function public.unmark_incentive_complete(text) to authenticated;

-- ============================================
-- 4. RPC Function: update_coin_rates_daily
-- ============================================
-- This should be called daily (via cron job or manually) to update all users' coin rates
-- based on their previous day's incentive completions

create or replace function public.update_coin_rates_daily()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_yesterday date := current_date - interval '1 day';
  v_updated_count integer := 0;
  v_user_record record;
begin
  -- Loop through all users and update their coin rates based on yesterday's completions
  for v_user_record in
    select
      us.user_id,
      coalesce(count(di.id), 0) as completed_count
    from public.user_state us
    left join public.daily_incentives di
      on di.user_id = us.user_id and di.date = v_yesterday
    group by us.user_id
  loop
    -- Update coin rate: base 1 + yesterday's completions
    update public.user_state
    set
      coin_rate_per_sec = 1 + v_user_record.completed_count,
      updated_at = now()
    where user_id = v_user_record.user_id;

    v_updated_count := v_updated_count + 1;
  end loop;

  return jsonb_build_object(
    'success', true,
    'users_updated', v_updated_count,
    'date_processed', v_yesterday
  );
end;
$$;

grant execute on function public.update_coin_rates_daily() to authenticated;

-- ============================================
-- 5. RPC Function: get_today_incentives
-- ============================================
-- Get user's incentive completion status for today

create or replace function public.get_today_incentives()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_today date := current_date;
  v_yesterday date := current_date - interval '1 day';
  v_completed_today text[];
  v_completed_yesterday integer;
  v_current_rate integer;
  v_next_rate integer;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Get today's completed incentives
  select array_agg(incentive_type) into v_completed_today
  from public.daily_incentives
  where user_id = v_user_id and date = v_today;

  -- Get yesterday's completion count
  select count(*) into v_completed_yesterday
  from public.daily_incentives
  where user_id = v_user_id and date = v_yesterday;

  -- Get current coin rate from user_state
  select coin_rate_per_sec into v_current_rate
  from public.user_state
  where user_id = v_user_id;

  -- Calculate next day's rate based on today's completions
  v_next_rate := 1 + coalesce(array_length(v_completed_today, 1), 0);

  return jsonb_build_object(
    'completed_today', coalesce(v_completed_today, array[]::text[]),
    'completed_count_today', coalesce(array_length(v_completed_today, 1), 0),
    'completed_count_yesterday', v_completed_yesterday,
    'current_rate', v_current_rate,
    'next_day_rate', v_next_rate
  );
end;
$$;

grant execute on function public.get_today_incentives() to authenticated;

-- ============================================
-- Success message
-- ============================================

do $$
begin
  raise notice 'Daily incentives system created successfully!';
  raise notice 'Tables: daily_incentives';
  raise notice 'Functions: mark_incentive_complete, unmark_incentive_complete, update_coin_rates_daily, get_today_incentives';
end $$;


