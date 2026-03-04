-- =========================
-- Extensions
-- =========================
create extension if not exists pgcrypto;

-- =========================
-- Tables
-- =========================

-- Public profile (safe to read)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default '',
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Per-user game state
create table if not exists public.user_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  coins bigint not null default 0,
  coin_rate_per_sec integer not null default 1,
  last_claim_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Friends relationship (directional rows)
-- user_id -> friend_id
create table if not exists public.friends (
  user_id uuid not null references auth.users(id) on delete cascade,
  friend_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, friend_id),
  check (user_id <> friend_id)
);

create index if not exists friends_friend_id_idx on public.friends(friend_id);
create index if not exists friends_status_idx on public.friends(status);

-- Inventory (gifts/items)
create table if not exists public.inventory (
  user_id uuid not null references auth.users(id) on delete cascade,
  gift_id text not null,
  qty integer not null default 0 check (qty >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, gift_id)
);

-- Gift transaction log
create table if not exists public.gift_transactions (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references auth.users(id) on delete cascade,
  to_user_id uuid not null references auth.users(id) on delete cascade,
  gift_id text not null,
  qty integer not null check (qty > 0),
  message text check (length(message) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists gift_tx_from_idx on public.gift_transactions(from_user_id, created_at desc);
create index if not exists gift_tx_to_idx on public.gift_transactions(to_user_id, created_at desc);

-- =========================
-- Updated_at trigger helper
-- =========================
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

drop trigger if exists user_state_set_updated_at on public.user_state;
create trigger user_state_set_updated_at
before update on public.user_state
for each row execute function public.set_updated_at();

drop trigger if exists friends_set_updated_at on public.friends;
create trigger friends_set_updated_at
before update on public.friends
for each row execute function public.set_updated_at();

-- =========================
-- Auto-provision user rows
-- =========================
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', ''))
  on conflict (id) do nothing;

  insert into public.user_state (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- =========================
-- RLS: enable
-- =========================
alter table public.profiles enable row level security;
alter table public.user_state enable row level security;
alter table public.friends enable row level security;
alter table public.inventory enable row level security;
alter table public.gift_transactions enable row level security;

-- =========================
-- RLS Policies
-- =========================

-- PROFILES
-- Anyone logged in can read profiles (for friend display).
drop policy if exists "profiles_read_all_authenticated" on public.profiles;
create policy "profiles_read_all_authenticated"
on public.profiles
for select
to authenticated
using (true);

-- Users can insert/update only their own profile
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own"
on public.profiles
for insert
to authenticated
with check (id = auth.uid());

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own"
on public.profiles
for update
to authenticated
using (id = auth.uid())
with check (id = auth.uid());

-- USER_STATE
drop policy if exists "user_state_select_own" on public.user_state;
create policy "user_state_select_own"
on public.user_state
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "user_state_update_own" on public.user_state;
create policy "user_state_update_own"
on public.user_state
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- No direct inserts from client (provisioned by trigger)
-- (Optional) If you want to allow insert:
-- create policy for insert with check (user_id = auth.uid());

-- INVENTORY
drop policy if exists "inventory_select_own" on public.inventory;
create policy "inventory_select_own"
on public.inventory
for select
to authenticated
using (user_id = auth.uid());

drop policy if exists "inventory_upsert_own" on public.inventory;
create policy "inventory_upsert_own"
on public.inventory
for insert
to authenticated
with check (user_id = auth.uid());

drop policy if exists "inventory_update_own" on public.inventory;
create policy "inventory_update_own"
on public.inventory
for update
to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

-- FRIENDS
-- Users can view friendships where they are either side
drop policy if exists "friends_select_involving_me" on public.friends;
create policy "friends_select_involving_me"
on public.friends
for select
to authenticated
using (user_id = auth.uid() or friend_id = auth.uid());

-- Create friend request: only requester can insert with status=pending
drop policy if exists "friends_insert_request" on public.friends;
create policy "friends_insert_request"
on public.friends
for insert
to authenticated
with check (
  user_id = auth.uid()
  and status = 'pending'
);

-- Accept: only the recipient (friend_id) can update status to accepted
drop policy if exists "friends_accept_by_recipient" on public.friends;
create policy "friends_accept_by_recipient"
on public.friends
for update
to authenticated
using (friend_id = auth.uid())
with check (friend_id = auth.uid());

-- GIFT TRANSACTIONS
-- Users can read transactions involving themselves
drop policy if exists "gift_tx_select_involving_me" on public.gift_transactions;
create policy "gift_tx_select_involving_me"
on public.gift_transactions
for select
to authenticated
using (from_user_id = auth.uid() or to_user_id = auth.uid());

-- Disallow direct inserts from client (force RPC for atomicity)
-- (No INSERT policy created)

-- =========================
-- RPC: claim coins (server-side)
-- =========================
create or replace function public.claim_coins()
returns table (earned bigint, new_balance bigint, claimed_at timestamptz)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_now timestamptz := now();
  v_rate integer;
  v_last timestamptz;
  v_earned bigint;
  v_balance bigint;
begin
  if v_user is null then
    raise exception 'Not authenticated';
  end if;

  select coin_rate_per_sec, last_claim_at, coins
    into v_rate, v_last, v_balance
  from public.user_state
  where user_id = v_user
  for update;

  -- Earned = floor(seconds * rate)
  v_earned := greatest(0, floor(extract(epoch from (v_now - v_last)) * v_rate)::bigint);

  update public.user_state
  set coins = coins + v_earned,
      last_claim_at = v_now
  where user_id = v_user;

  return query
  select v_earned, (v_balance + v_earned), v_now;
end;
$$;

grant execute on function public.claim_coins() to authenticated;

-- =========================
-- RPC: send gift (server-side, atomic)
-- =========================
create or replace function public.send_gift(
  p_to_user_id uuid,
  p_gift_id text,
  p_qty integer,
  p_receiver_coin_bonus bigint default 0
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_from uuid := auth.uid();
  v_status text;
  v_have int;
begin
  if v_from is null then
    raise exception 'Not authenticated';
  end if;

  if p_to_user_id is null or p_to_user_id = v_from then
    raise exception 'Invalid recipient';
  end if;

  if p_gift_id is null or length(trim(p_gift_id)) = 0 then
    raise exception 'Invalid gift_id';
  end if;

  if p_qty is null or p_qty <= 0 then
    raise exception 'Invalid qty';
  end if;

  -- Must be accepted friends (either direction accepted)
  select status into v_status
  from public.friends
  where (user_id = v_from and friend_id = p_to_user_id)
     or (user_id = p_to_user_id and friend_id = v_from)
  order by case when status = 'accepted' then 0 else 1 end
  limit 1;

  if v_status is distinct from 'accepted' then
    raise exception 'Not friends (accepted required)';
  end if;

  -- Lock sender inventory row
  select qty into v_have
  from public.inventory
  where user_id = v_from and gift_id = p_gift_id
  for update;

  if v_have is null or v_have < p_qty then
    raise exception 'Not enough inventory';
  end if;

  -- Decrement sender inventory
  update public.inventory
  set qty = qty - p_qty,
      updated_at = now()
  where user_id = v_from and gift_id = p_gift_id;

  -- Log transaction
  insert into public.gift_transactions(from_user_id, to_user_id, gift_id, qty)
  values (v_from, p_to_user_id, p_gift_id, p_qty);

  -- Optional: reward receiver (coins bonus)
  if p_receiver_coin_bonus is not null and p_receiver_coin_bonus > 0 then
    update public.user_state
    set coins = coins + p_receiver_coin_bonus
    where user_id = p_to_user_id;
  end if;
end;
$$;

grant execute on function public.send_gift(uuid, text, integer, bigint) to authenticated;
-- =========================
-- RPC: send gold bar (purchased with coins)
-- =========================
create or replace function public.send_gold_bar(
  p_to_user_id uuid,
  p_qty integer,
  p_message text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_from uuid := auth.uid();
  v_status text;
  v_sender_coins bigint;
  v_cost bigint;
  v_sanitized_message text;
begin
  if v_from is null then
    raise exception 'Not authenticated';
  end if;

  if p_to_user_id is null or p_to_user_id = v_from then
    raise exception 'Invalid recipient';
  end if;

  if p_qty is null or p_qty <= 0 then
    raise exception 'Invalid quantity';
  end if;

  -- Sanitize and validate message
  if p_message is not null then
    v_sanitized_message := trim(p_message);
    if length(v_sanitized_message) > 500 then
      raise exception 'Message too long (max 500 characters)';
    end if;
    if length(v_sanitized_message) = 0 then
      v_sanitized_message := null;
    end if;
  end if;

  -- Calculate cost (1000 coins per gold bar)
  v_cost := p_qty * 1000;

  -- Must be accepted friends (either direction accepted)
  select status into v_status
  from public.friends
  where (user_id = v_from and friend_id = p_to_user_id)
     or (user_id = p_to_user_id and friend_id = v_from)
  order by case when status = 'accepted' then 0 else 1 end
  limit 1;

  if v_status is distinct from 'accepted' then
    raise exception 'Not friends (accepted required)';
  end if;

  -- Lock sender's user_state and check coins
  select coins into v_sender_coins
  from public.user_state
  where user_id = v_from
  for update;

  if v_sender_coins is null or v_sender_coins < v_cost then
    raise exception 'Not enough coins (need % coins)', v_cost;
  end if;

  -- Deduct coins from sender
  update public.user_state
  set coins = coins - v_cost,
      updated_at = now()
  where user_id = v_from;

  -- Add gold bars to receiver's inventory
  insert into public.inventory (user_id, gift_id, qty)
  values (p_to_user_id, 'gold_bar', p_qty)
  on conflict (user_id, gift_id)
  do update set
    qty = inventory.qty + p_qty,
    updated_at = now();

  -- Log transaction with message
  insert into public.gift_transactions(from_user_id, to_user_id, gift_id, qty, message)
  values (v_from, p_to_user_id, 'gold_bar', p_qty, v_sanitized_message);
end;
$$;

grant execute on function public.send_gold_bar(uuid, integer, text) to authenticated;

-- =========================
-- Currency Exchange System
-- =========================

-- RPC: exchange_coins_for_gold_bars
create or replace function public.exchange_coins_for_gold_bars(
  p_qty integer
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_cost bigint;
  v_user_coins bigint;
  v_new_balance bigint;
  v_new_gold_bars integer;
begin
  -- Validate authentication
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Validate quantity
  if p_qty is null or p_qty <= 0 then
    raise exception 'Invalid quantity (must be positive)';
  end if;

  -- Calculate cost (1000 coins per gold bar)
  v_cost := p_qty * 1000;

  -- Lock user_state and check coin balance
  select coins into v_user_coins
  from public.user_state
  where user_id = v_user_id
  for update;

  if v_user_coins is null then
    raise exception 'User state not found';
  end if;

  if v_user_coins < v_cost then
    raise exception 'Not enough coins (need % coins, have % coins)', v_cost, v_user_coins;
  end if;

  -- Deduct coins from user
  update public.user_state
  set coins = coins - v_cost,
      updated_at = now()
  where user_id = v_user_id;

  v_new_balance := v_user_coins - v_cost;

  -- Add gold bars to inventory
  insert into public.inventory (user_id, gift_id, qty)
  values (v_user_id, 'gold_bar', p_qty)
  on conflict (user_id, gift_id)
  do update set
    qty = inventory.qty + p_qty,
    updated_at = now()
  returning qty into v_new_gold_bars;

  -- Return success with updated balances
  return jsonb_build_object(
    'success', true,
    'exchanged_qty', p_qty,
    'cost', v_cost,
    'new_coin_balance', v_new_balance,
    'new_gold_bar_qty', v_new_gold_bars
  );
end;
$$;

grant execute on function public.exchange_coins_for_gold_bars(integer) to authenticated;

-- =========================
-- Store and Coupon System
-- =========================

-- Coupon transactions table
create table if not exists public.coupon_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  coupon_id text not null,
  transaction_type text not null check (transaction_type in ('purchase', 'redemption')),
  gold_bars_spent integer,
  created_at timestamptz not null default now()
);

create index if not exists idx_coupon_transactions_user_id on public.coupon_transactions(user_id);
create index if not exists idx_coupon_transactions_created_at on public.coupon_transactions(created_at desc);

-- RLS for coupon_transactions
alter table public.coupon_transactions enable row level security;

create policy "Users can view their own coupon transactions"
  on public.coupon_transactions
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own coupon transactions"
  on public.coupon_transactions
  for insert
  with check (auth.uid() = user_id);

-- RPC: redeem_reward
create or replace function public.redeem_reward(
  p_reward_id text,
  p_cost integer
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_gold_bars integer;
  v_coupon_id text;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_reward_id is null or p_cost is null or p_cost <= 0 then
    raise exception 'Invalid reward or cost';
  end if;

  -- Map reward_id to coupon_id
  if p_reward_id = 'dining_outside' then
    v_coupon_id := 'dining_outside_coupon';
  else
    raise exception 'Unknown reward: %', p_reward_id;
  end if;

  -- Lock and check gold bar balance
  select qty into v_gold_bars
  from public.inventory
  where user_id = v_user_id and gift_id = 'gold_bar'
  for update;

  if v_gold_bars is null or v_gold_bars < p_cost then
    raise exception 'Not enough gold bars (need % gold bars)', p_cost;
  end if;

  -- Deduct gold bars
  update public.inventory
  set qty = qty - p_cost,
      updated_at = now()
  where user_id = v_user_id and gift_id = 'gold_bar';

  -- Add coupon to inventory
  insert into public.inventory (user_id, gift_id, qty)
  values (v_user_id, v_coupon_id, 1)
  on conflict (user_id, gift_id)
  do update set
    qty = inventory.qty + 1,
    updated_at = now();

  -- Log transaction
  insert into public.coupon_transactions(user_id, coupon_id, transaction_type, gold_bars_spent)
  values (v_user_id, v_coupon_id, 'purchase', p_cost);
end;
$$;

grant execute on function public.redeem_reward(text, integer) to authenticated;

-- RPC: use_coupon
create or replace function public.use_coupon(
  p_coupon_id text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_coupon_qty integer;
begin
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  if p_coupon_id is null then
    raise exception 'Invalid coupon';
  end if;

  -- Lock and check coupon balance
  select qty into v_coupon_qty
  from public.inventory
  where user_id = v_user_id and gift_id = p_coupon_id
  for update;

  if v_coupon_qty is null or v_coupon_qty < 1 then
    raise exception 'You do not have this coupon';
  end if;

  -- Remove coupon
  update public.inventory
  set qty = qty - 1,
      updated_at = now()
  where user_id = v_user_id and gift_id = p_coupon_id;

  -- Delete row if quantity reaches 0
  delete from public.inventory
  where user_id = v_user_id and gift_id = p_coupon_id and qty <= 0;

  -- Log redemption
  insert into public.coupon_transactions(user_id, coupon_id, transaction_type)
  values (v_user_id, p_coupon_id, 'redemption');
end;
$$;

grant execute on function public.use_coupon(text) to authenticated;

-- =========================
-- Daily Incentives System
-- =========================

-- Daily incentives table
create table if not exists public.daily_incentives (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  incentive_type text not null check (incentive_type in ('reading', 'workout', 'healthy_eating', 'meditation', 'reflection')),
  completed_at timestamptz not null default now(),
  date date not null default current_date,
  created_at timestamptz not null default now()
);

create unique index if not exists idx_daily_incentives_unique
  on public.daily_incentives(user_id, incentive_type, date);

create index if not exists idx_daily_incentives_user_date on public.daily_incentives(user_id, date desc);
create index if not exists idx_daily_incentives_date on public.daily_incentives(date desc);

-- RLS for daily_incentives
alter table public.daily_incentives enable row level security;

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

-- RPC: mark_incentive_complete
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

  select exists(
    select 1 from public.daily_incentives
    where user_id = v_user_id
      and incentive_type = p_incentive_type
      and date = v_today
  ) into v_already_exists;

  if v_already_exists then
    raise exception 'Incentive already completed today';
  end if;

  insert into public.daily_incentives (user_id, incentive_type, date)
  values (v_user_id, p_incentive_type, v_today);

  select count(*) into v_completed_count
  from public.daily_incentives
  where user_id = v_user_id and date = v_today;

  v_next_rate := 1 + v_completed_count;

  return jsonb_build_object(
    'success', true,
    'completed_today', v_completed_count,
    'next_day_rate', v_next_rate
  );
end;
$$;

grant execute on function public.mark_incentive_complete(text) to authenticated;

-- RPC: unmark_incentive_complete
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

  delete from public.daily_incentives
  where user_id = v_user_id
    and incentive_type = p_incentive_type
    and date = v_today;

  select count(*) into v_completed_count
  from public.daily_incentives
  where user_id = v_user_id and date = v_today;

  v_next_rate := 1 + v_completed_count;

  return jsonb_build_object(
    'success', true,
    'completed_today', v_completed_count,
    'next_day_rate', v_next_rate
  );
end;
$$;

grant execute on function public.unmark_incentive_complete(text) to authenticated;

-- RPC: update_coin_rates_daily (should be called via cron)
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
  for v_user_record in
    select
      us.user_id,
      coalesce(count(di.id), 0) as completed_count
    from public.user_state us
    left join public.daily_incentives di
      on di.user_id = us.user_id and di.date = v_yesterday
    group by us.user_id
  loop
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

-- RPC: get_today_incentives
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

  select array_agg(incentive_type) into v_completed_today
  from public.daily_incentives
  where user_id = v_user_id and date = v_today;

  select count(*) into v_completed_yesterday
  from public.daily_incentives
  where user_id = v_user_id and date = v_yesterday;

  select coin_rate_per_sec into v_current_rate
  from public.user_state
  where user_id = v_user_id;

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

