# Gold Bar Gift System - Update Guide

## What Changed

The gift system has been updated to allow players to send **Gold Bars** purchased with coins instead of requiring inventory items.

### Key Features:
- 🏆 **Gold Bars**: Cost 1000 coins each
- 💰 **Auto-detection**: UI shows how many gold bars you can afford
- 🎁 **Direct sending**: Purchase and send in one action
- 📊 **Visual feedback**: Gold bar icon (trophy) throughout the UI

## Setup Instructions

### Step 1: Add the New Database Function

Run this SQL in your Supabase SQL Editor:

```sql
-- Copy and paste the entire contents of:
-- database_info/add_send_gold_bar_function.sql
```

Or manually run:

1. Go to Supabase Dashboard → SQL Editor
2. Open `database_info/add_send_gold_bar_function.sql`
3. Copy all the contents
4. Paste into SQL Editor
5. Click **Run**

### Step 2: Restart Your Dev Server

If you have the dev server running:

1. Stop it (Ctrl+C in the terminal)
2. Start it again: `npm run dev`

### Step 3: Test the New Feature

1. **Check your coins**: Go to the dashboard and claim some coins (you need at least 1000)
2. **Go to Friends tab**
3. **Click "Send Gift"** on a friend
4. **You'll see**:
   - Your current coin balance
   - Maximum gold bars you can afford
   - Input to select quantity
   - Cost calculation (quantity × 1000)
5. **Send the gift**!

## How It Works

### For the Sender:
1. Click "Send Gift" on a friend
2. Dialog shows:
   - Your current coins
   - Max gold bars you can afford (coins ÷ 1000)
   - Quantity selector
   - Total cost display
3. Select quantity (default: 1)
4. Click "Send X Gold Bar(s)"
5. Coins are deducted from your balance
6. Gold bars are added to recipient's inventory
7. Transaction is logged

### For the Recipient:
1. Gold bars appear in their **Inventory** page
2. Shows with a trophy icon 🏆
3. Can see who sent it in "Received Gifts"

## UI Updates

### Friends Page
- **New dialog design** with coin balance display
- **Auto-calculation** of max affordable gold bars
- **Quantity selector** with validation
- **Cost preview** updates in real-time
- **Trophy icon** for gold bars

### Inventory Page
- **Trophy icon** (🏆) for gold bars instead of generic gift icon
- **Proper naming**: "Gold Bar" instead of "gold_bar"
- **Gift history** shows gold bar icon in transactions

## Technical Details

### New RPC Function: `send_gold_bar`

**Parameters:**
- `p_to_user_id` (uuid): Recipient's user ID
- `p_qty` (integer): Number of gold bars to send

**What it does:**
1. Validates authentication
2. Checks friendship status (must be accepted)
3. Calculates cost (qty × 1000)
4. Locks sender's user_state row
5. Verifies sender has enough coins
6. Deducts coins from sender
7. Adds gold bars to recipient's inventory
8. Logs transaction in gift_transactions table

**Error messages:**
- "Not authenticated" - User not logged in
- "Invalid recipient" - Invalid or self-send
- "Invalid quantity" - Quantity ≤ 0
- "Not friends (accepted required)" - Not friends or pending
- "Not enough coins (need X coins)" - Insufficient balance

### Database Changes

**New function:** `public.send_gold_bar(uuid, integer)`
- Atomic transaction (all or nothing)
- Row-level locking prevents race conditions
- Proper error handling

**No schema changes needed** - uses existing tables:
- `user_state` - for coin deduction
- `inventory` - for gold bar storage
- `gift_transactions` - for logging
- `friends` - for validation

## Testing Checklist

- [ ] Run the SQL migration
- [ ] Restart dev server
- [ ] Claim coins (get at least 1000)
- [ ] Open Friends page
- [ ] Click "Send Gift" on a friend
- [ ] Verify coin balance shows correctly
- [ ] Verify max gold bars calculation
- [ ] Change quantity and see cost update
- [ ] Send 1 gold bar
- [ ] Check your coins decreased by 1000
- [ ] Check recipient's inventory (if you have access)
- [ ] Check Inventory page → Sent Gifts
- [ ] Verify gold bar shows with trophy icon

## Troubleshooting

### "Function send_gold_bar does not exist"
- Make sure you ran the SQL migration
- Check Supabase logs for errors
- Verify the function exists:
  ```sql
  SELECT routine_name 
  FROM information_schema.routines 
  WHERE routine_schema = 'public' 
  AND routine_name = 'send_gold_bar';
  ```

### "Not enough coins" error
- Claim more coins from the dashboard
- Wait for coins to accumulate
- Check your actual balance in the dashboard

### Dialog doesn't show coin balance
- Refresh the page
- Check browser console for errors
- Make sure you're logged in

### Gold bars not appearing in inventory
- Check the Inventory page
- Refresh the page
- Verify the transaction in Supabase:
  ```sql
  SELECT * FROM gift_transactions 
  WHERE gift_id = 'gold_bar' 
  ORDER BY created_at DESC;
  ```

## Future Enhancements

Possible additions:
- Different gift types with different costs
- Bulk discounts (e.g., 10 gold bars for 9000 coins)
- Gift bundles
- Special event gifts
- Gift unwrapping animations
- Notification system for received gifts

---

**Status**: ✅ Ready to use!  
**Cost**: 1000 coins per gold bar  
**Icon**: 🏆 Trophy  

