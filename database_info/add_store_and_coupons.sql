-- Store and Coupon System for CoinHero
-- Run this in your Supabase SQL Editor

-- ============================================
-- 1. Create coupon_transactions table
-- ============================================

create table if not exists public.coupon_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  coupon_id text not null,
  transaction_type text not null check (transaction_type in ('purchase', 'redemption')),
  gold_bars_spent integer, -- Only for purchases
  created_at timestamptz not null default now()
);

-- Add indexes for performance
create index if not exists idx_coupon_transactions_user_id on public.coupon_transactions(user_id);
create index if not exists idx_coupon_transactions_created_at on public.coupon_transactions(created_at desc);

-- Enable RLS
alter table public.coupon_transactions enable row level security;

-- RLS Policies for coupon_transactions
create policy "Users can view their own coupon transactions"
  on public.coupon_transactions
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own coupon transactions"
  on public.coupon_transactions
  for insert
  with check (auth.uid() = user_id);

-- ============================================
-- 2. RPC Function: redeem_reward
-- ============================================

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
  -- For now, we have one reward: "-- Store and Coupon System for CoinHero
-- Run this in your Supabase SQL Editor

-- ============================================
-- 1. Create coupon_transactions table
-- ============================================

create table if not exists public.coupon_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  coupon_id text not null,
  transaction_type text not null check (transaction_type in ('purchase', 'redemption')),
  gold_bars_spent integer, -- Only for purchases
  created_at timestamptz not null default now()
);

-- Add indexes for performance
create index if not exists idx_coupon_transactions_user_id on public.coupon_transactions(user_id);
create index if not exists idx_coupon_transactions_created_at on public.coupon_transactions(created_at desc);

-- Enable RLS
alter table public.coupon_transactions enable row level security;

-- RLS Policies for coupon_transactions
create policy "Users can view their own coupon transactions"
  on public.coupon_transactions
  for select
  using (auth.uid() = user_id);

create policy "Users can insert their own coupon transactions"
  on public.coupon_transactions
  for insert
  with check (auth.uid() = user_id);

-- ============================================
-- 2. RPC Function: redeem_reward
-- ============================================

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
  -- For now, we have one reward: "dining_outside" -> "dining_outside_coupon"
  if p_reward_id = 'dining_outside' then
    v_coupon_id := 'dining_outside_coupon';
  else
    raise exception 'Unknown reward: %', p_reward_id;
  end if;

  -- Lock user's inventory row for gold_bar and check balance
  select qty into v_gold_bars
  from public.inventory
  where user_id = v_user_id and gift_id = 'gold_bar'
  for update;

  if v_gold_bars is null or v_gold_bars < p_cost then
    raise exception 'Not enough gold bars (need % gold bars)', p_cost;
  end if;

  -- Deduct gold bars from inventory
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

  -- Log the transaction
  insert into public.coupon_transactions(user_id, coupon_id, transaction_type, gold_bars_spent)
  values (v_user_id, v_coupon_id, 'purchase', p_cost);
end;
$$;

grant execute on function public.redeem_reward(text, integer) to authenticated;

-- ============================================
-- 3. RPC Function: use_coupon
-- ============================================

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

  -- Lock user's inventory row for this coupon and check balance
  select qty into v_coupon_qty
  from public.inventory
  where user_id = v_user_id and gift_id = p_coupon_id
  for update;

  if v_coupon_qty is null or v_coupon_qty < 1 then
    raise exception 'You do not have this coupon';
  end if;

  -- Remove one coupon from inventory
  update public.inventory
  set qty = qty - 1,
      updated_at = now()
  where user_id = v_user_id and gift_id = p_coupon_id;

  -- Delete the row if quantity reaches 0
  delete from public.inventory
  where user_id = v_user_id and gift_id = p_coupon_id and qty <= 0;

  -- Log the redemption
  insert into public.coupon_transactions(user_id, coupon_id, transaction_type)
  values (v_user_id, p_coupon_id, 'redemption');
end;
$$;

grant execute on function public.use_coupon(text) to authenticated;

-- ============================================
-- Success message
-- ============================================

do $$
begin
  raise notice 'Store and coupon system created successfully!';
  raise notice 'Tables: coupon_transactions';
  raise notice 'Functions: redeem_reward, use_coupon';
end $$;

" -> "dining_outside_coupon"
  if p_reward_id = 'dining_outside' then
    v_coupon_id := 'dining_outside_coupon';
  else
    raise exception 'Unknown reward: %', p_reward_id;
  end if;

  -- Lock user's inventory row for gold_bar and check balance
  select qty into v_gold_bars
  from public.inventory
  where user_id = v_user_id and gift_id = 'gold_bar'
  for update;

  if v_gold_bars is null or v_gold_bars < p_cost then
    raise exception 'Not enough gold bars (need % gold bars)', p_cost;
  end if;

  -- Deduct gold bars from inventory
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

  -- Log the transaction
  insert into public.coupon_transactions(user_id, coupon_id, transaction_type, gold_bars_spent)
  values (v_user_id, v_coupon_id, 'purchase', p_cost);
end;
$$;

grant execute on function public.redeem_reward(text, integer) to authenticated;

-- ============================================
-- 3. RPC Function: use_coupon
-- ============================================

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

  -- Lock user's inventory row for this coupon and check balance
  select qty into v_coupon_qty
  from public.inventory
  where user_id = v_user_id and gift_id = p_coupon_id
  for update;

  if v_coupon_qty is null or v_coupon_qty < 1 then
    raise exception 'You do not have this coupon';
  end if;

  -- Remove one coupon from inventory
  update public.inventory
  set qty = qty - 1,
      updated_at = now()
  where user_id = v_user_id and gift_id = p_coupon_id;

  -- Delete the row if quantity reaches 0
  delete from public.inventory
  where user_id = v_user_id and gift_id = p_coupon_id and qty <= 0;

  -- Log the redemption
  insert into public.coupon_transactions(user_id, coupon_id, transaction_type)
  values (v_user_id, p_coupon_id, 'redemption');
end;
$$;

grant execute on function public.use_coupon(text) to authenticated;

-- ============================================
-- Success message
-- ============================================

do $$
begin
  raise notice 'Store and coupon system created successfully!';
  raise notice 'Tables: coupon_transactions';
  raise notice 'Functions: redeem_reward, use_coupon';
end $$;

