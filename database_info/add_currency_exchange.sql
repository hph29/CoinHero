-- Currency Exchange Feature for CoinHero
-- Run this in your Supabase SQL Editor

-- ============================================
-- RPC: exchange_coins_for_gold_bars
-- ============================================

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

-- ============================================
-- Success message
-- ============================================

do $$
begin
  raise notice 'Currency exchange system created successfully!';
  raise notice 'Function: exchange_coins_for_gold_bars(p_qty integer)';
  raise notice 'Exchange rate: 1000 coins = 1 gold bar';
end $$;

