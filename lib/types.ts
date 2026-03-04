// Database types based on the schema
export type Profile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  created_at: string;
  updated_at: string;
};

export type UserState = {
  user_id: string;
  coins: number;
  coin_rate_per_sec: number;
  last_claim_at: string;
  created_at: string;
  updated_at: string;
};

export type FriendStatus = 'pending' | 'accepted';

export type Friend = {
  user_id: string;
  friend_id: string;
  status: FriendStatus;
  created_at: string;
  updated_at: string;
};

export type Inventory = {
  user_id: string;
  gift_id: string;
  qty: number;
  updated_at: string;
};

export type GiftTransaction = {
  id: string;
  from_user_id: string;
  to_user_id: string;
  gift_id: string;
  qty: number;
  message: string | null;
  created_at: string;
};

// Extended types with joined data
export type FriendWithProfile = Friend & {
  profile: Profile;
};

export type GiftTransactionWithProfiles = GiftTransaction & {
  from_profile: Profile;
  to_profile: Profile;
};

// RPC function return types
export type ClaimCoinsResult = {
  earned: number;
  new_balance: number;
  claimed_at: string;
};

// Form types
export type SendGiftFormData = {
  to_user_id: string;
  gift_id: string;
  qty: number;
  receiver_coin_bonus?: number;
};

export type AddFriendFormData = {
  friend_id: string;
};

// Store and Coupon types
export type CouponTransactionType = 'purchase' | 'redemption';

export type CouponTransaction = {
  id: string;
  user_id: string;
  coupon_id: string;
  transaction_type: CouponTransactionType;
  gold_bars_spent: number | null;
  created_at: string;
};

export type Reward = {
  id: string;
  name: string;
  description: string;
  cost: number; // Cost in gold bars
  coupon_id: string;
  icon?: string;
};

export type CouponItem = {
  id: string;
  name: string;
  description: string;
  icon?: string;
};

// Daily Incentives types
export type IncentiveType = 'reading' | 'workout' | 'healthy_eating' | 'meditation' | 'reflection';

export type DailyIncentive = {
  id: string;
  user_id: string;
  incentive_type: IncentiveType;
  completed_at: string;
  date: string;
  created_at: string;
};

export type IncentiveDefinition = {
  type: IncentiveType;
  name: string;
  description: string;
  icon: string;
};

export type IncentiveStatus = {
  completed_today: IncentiveType[];
  completed_count_today: number;
  completed_count_yesterday: number;
  current_rate: number;
  next_day_rate: number;
};

// Gift Request types
export type GiftRequestStatus = 'pending' | 'accepted' | 'rejected';

export type GiftRequest = {
  id: string;
  from_user_id: string;
  to_user_id: string;
  currency_type: string;
  qty: number;
  message: string | null;
  status: GiftRequestStatus;
  rejection_reason: string | null;
  created_at: string;
  updated_at: string;
};

// Extended type with profile data
export type GiftRequestWithProfile = GiftRequest & {
  from_profile?: Profile;
  to_profile?: Profile;
};
