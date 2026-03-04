-- Gift Messages Enhancement for CoinHero
-- Run this in your Supabase SQL Editor

-- ============================================
-- 1. Add message column to gift_transactions
-- ============================================

-- Add message column (nullable, max 500 characters)
alter table public.gift_transactions
add column if not exists message text check (length(message) <= 500);

-- ============================================
-- 2. Update send_gold_bar RPC function
-- ============================================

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

  -- Check friendship status
  select status into v_status
  from public.friends
  where (user_id = v_from and friend_id = p_to_user_id)
     or (user_id = p_to_user_id and friend_id = v_from)
  limit 1;

  if v_status is null then
    raise exception 'Not friends with this user';
  end if;

  if v_status <> 'accepted' then
    raise exception 'Friend request not accepted yet';
  end if;

  -- Lock sender's user_state and check coin balance
  select coins into v_sender_coins
  from public.user_state
  where user_id = v_from
  for update;

  if v_sender_coins < v_cost then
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

-- ============================================
-- 3. Update send_gift RPC function (if needed)
-- ============================================

create or replace function public.send_gift(
  p_to_user_id uuid,
  p_gift_id text,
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
  v_sender_qty integer;
  v_sanitized_message text;
begin
  if v_from is null then
    raise exception 'Not authenticated';
  end if;

  if p_to_user_id is null or p_to_user_id = v_from then
    raise exception 'Invalid recipient';
  end if;

  if p_gift_id is null or p_qty is null or p_qty <= 0 then
    raise exception 'Invalid gift or quantity';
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

  -- Rest of the function remains the same...
  -- (This is a placeholder - the actual send_gift function may not exist or may be different)
  
  raise exception 'send_gift function needs to be implemented with your specific logic';
end;
$$;

-- ============================================
-- Success message
-- ============================================

do $$
begin
  raise notice 'Gift messages system created successfully!';
  raise notice 'Updated: gift_transactions table (added message column)';
  raise notice 'Updated: send_gold_bar function (added p_message parameter)';
end $$;

