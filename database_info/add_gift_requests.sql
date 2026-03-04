-- ============================================
-- Gift Request Feature for CoinHero
-- ============================================
-- This migration adds the gift request system where users can request
-- currencies from friends, and friends can accept or reject those requests.

-- ============================================
-- 1. Create gift_requests table
-- ============================================

create table if not exists public.gift_requests (
  id uuid primary key default gen_random_uuid(),
  from_user_id uuid not null references auth.users(id) on delete cascade,
  to_user_id uuid not null references auth.users(id) on delete cascade,
  currency_type text not null,
  qty integer not null check (qty > 0),
  message text check (length(message) <= 500),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'rejected')),
  rejection_reason text check (length(rejection_reason) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (from_user_id <> to_user_id)
);

-- Indexes for efficient queries
create index if not exists gift_requests_from_idx on public.gift_requests(from_user_id, created_at desc);
create index if not exists gift_requests_to_idx on public.gift_requests(to_user_id, created_at desc);
create index if not exists gift_requests_status_idx on public.gift_requests(status);

-- Updated_at trigger
drop trigger if exists gift_requests_set_updated_at on public.gift_requests;
create trigger gift_requests_set_updated_at
before update on public.gift_requests
for each row execute function public.set_updated_at();

-- ============================================
-- 2. RLS Policies for gift_requests
-- ============================================

alter table public.gift_requests enable row level security;

-- Users can view requests they sent
create policy "Users can view their sent requests"
on public.gift_requests
for select
using (auth.uid() = from_user_id);

-- Users can view requests they received
create policy "Users can view their received requests"
on public.gift_requests
for select
using (auth.uid() = to_user_id);

-- Users can create requests to their friends
create policy "Users can create requests to friends"
on public.gift_requests
for insert
with check (
  auth.uid() = from_user_id
  and exists (
    select 1 from public.friends
    where user_id = auth.uid()
    and friend_id = to_user_id
    and status = 'accepted'
  )
);

-- Users can update (accept/reject) requests they received
create policy "Users can update received requests"
on public.gift_requests
for update
using (auth.uid() = to_user_id)
with check (auth.uid() = to_user_id);

-- ============================================
-- 3. RPC Function: create_gift_request
-- ============================================

create or replace function public.create_gift_request(
  p_to_user_id uuid,
  p_currency_type text,
  p_qty integer,
  p_message text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_request_id uuid;
  v_sanitized_message text;
begin
  -- Validate authentication
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Validate inputs
  if p_to_user_id is null then
    raise exception 'Recipient user ID is required';
  end if;

  if v_user_id = p_to_user_id then
    raise exception 'Cannot request gift from yourself';
  end if;

  if p_currency_type is null or p_currency_type = '' then
    raise exception 'Currency type is required';
  end if;

  if p_qty is null or p_qty <= 0 then
    raise exception 'Quantity must be positive';
  end if;

  -- Check friendship exists (either direction)
  if not exists (
    select 1 from public.friends
    where (
      (user_id = v_user_id and friend_id = p_to_user_id)
      or (user_id = p_to_user_id and friend_id = v_user_id)
    )
    and status = 'accepted'
  ) then
    raise exception 'You can only request gifts from friends';
  end if;

  -- Sanitize message
  v_sanitized_message := trim(p_message);
  if v_sanitized_message = '' then
    v_sanitized_message := null;
  end if;

  -- Create gift request
  insert into public.gift_requests (
    from_user_id,
    to_user_id,
    currency_type,
    qty,
    message,
    status
  ) values (
    v_user_id,
    p_to_user_id,
    p_currency_type,
    p_qty,
    v_sanitized_message,
    'pending'
  )
  returning id into v_request_id;

  return jsonb_build_object(
    'success', true,
    'request_id', v_request_id
  );
end;
$$;

grant execute on function public.create_gift_request(uuid, text, integer, text) to authenticated;

-- ============================================
-- 4. RPC Function: accept_gift_request
-- ============================================

create or replace function public.accept_gift_request(
  p_request_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_request record;
  v_current_qty integer;
begin
  -- Validate authentication
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Lock and get the request
  select * into v_request
  from public.gift_requests
  where id = p_request_id
  and to_user_id = v_user_id
  for update;

  if not found then
    raise exception 'Gift request not found or you are not the recipient';
  end if;

  -- Check if already processed
  if v_request.status <> 'pending' then
    raise exception 'Gift request has already been %', v_request.status;
  end if;

  -- Check if user has enough currency
  select qty into v_current_qty
  from public.inventory
  where user_id = v_user_id
  and gift_id = v_request.currency_type
  for update;

  if v_current_qty is null then
    v_current_qty := 0;
  end if;

  if v_current_qty < v_request.qty then
    raise exception 'Not enough % (need %, have %)',
      v_request.currency_type, v_request.qty, v_current_qty;
  end if;

  -- Deduct currency from accepter (to_user)
  update public.inventory
  set qty = qty - v_request.qty,
      updated_at = now()
  where user_id = v_user_id
  and gift_id = v_request.currency_type;

  -- Add currency to requester (from_user)
  insert into public.inventory (user_id, gift_id, qty)
  values (v_request.from_user_id, v_request.currency_type, v_request.qty)
  on conflict (user_id, gift_id)
  do update set
    qty = inventory.qty + v_request.qty,
    updated_at = now();

  -- Create gift transaction record
  insert into public.gift_transactions (
    from_user_id,
    to_user_id,
    gift_id,
    qty,
    message
  ) values (
    v_user_id,
    v_request.from_user_id,
    v_request.currency_type,
    v_request.qty,
    'Accepted gift request'
  );

  -- Update request status
  update public.gift_requests
  set status = 'accepted',
      updated_at = now()
  where id = p_request_id;

  return jsonb_build_object(
    'success', true,
    'request_id', p_request_id,
    'status', 'accepted'
  );
end;
$$;

grant execute on function public.accept_gift_request(uuid) to authenticated;

-- ============================================
-- 5. RPC Function: reject_gift_request
-- ============================================

create or replace function public.reject_gift_request(
  p_request_id uuid,
  p_rejection_reason text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_request record;
  v_sanitized_reason text;
begin
  -- Validate authentication
  if v_user_id is null then
    raise exception 'Not authenticated';
  end if;

  -- Lock and get the request
  select * into v_request
  from public.gift_requests
  where id = p_request_id
  and to_user_id = v_user_id
  for update;

  if not found then
    raise exception 'Gift request not found or you are not the recipient';
  end if;

  -- Check if already processed
  if v_request.status <> 'pending' then
    raise exception 'Gift request has already been %', v_request.status;
  end if;

  -- Sanitize rejection reason
  v_sanitized_reason := trim(p_rejection_reason);
  if v_sanitized_reason = '' then
    v_sanitized_reason := null;
  end if;

  -- Update request status
  update public.gift_requests
  set status = 'rejected',
      rejection_reason = v_sanitized_reason,
      updated_at = now()
  where id = p_request_id;

  return jsonb_build_object(
    'success', true,
    'request_id', p_request_id,
    'status', 'rejected'
  );
end;
$$;

grant execute on function public.reject_gift_request(uuid, text) to authenticated;
