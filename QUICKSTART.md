# CoinHero - Quick Start Guide

Get up and running in 5 minutes!

## Prerequisites

- Node.js 18+ installed
- A Supabase account (free tier works great)

## 1. Get Your Supabase Anon Key

1. Go to [https://app.supabase.com](https://app.supabase.com)
2. Open your project
3. Click **Settings** (gear icon) → **API**
4. Copy the **anon/public** key (the long string starting with `eyJ...`)

## 2. Set Up Environment Variables

1. Open `.env.local` in the project root
2. Replace `YOUR_SUPABASE_ANON_KEY_HERE` with your actual key:

```env
NEXT_PUBLIC_SUPABASE_URL=https://iqtskqeqbrwglowhprpz.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## 3. Set Up the Database

1. In Supabase, go to **SQL Editor**
2. Click **New Query**
3. Copy everything from `database_info/DDL.sql`
4. Paste and click **Run**

## 4. Install and Run

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev
```

## 5. Create Your Account

1. Open [http://localhost:3000](http://localhost:3000)
2. Click **Sign up**
3. Enter your name and email
4. Check your email for the magic link
5. Click the link to log in

## 6. Start Playing!

You're all set! Your coins are accumulating right now. Click **Claim Coins** to collect them.

## What's Next?

### Add Test Inventory

To send gifts, you need items. Get your user ID from Supabase (**Authentication** → **Users**), then run in SQL Editor:

```sql
INSERT INTO public.inventory (user_id, gift_id, qty)
VALUES ('YOUR_USER_ID_HERE', 'coin_bag', 10);
```

### Test with Friends

1. Create a second account (different email or incognito mode)
2. Get the second user's ID from Supabase
3. Send a friend request using that ID
4. Accept it from the second account
5. Send gifts!

## Troubleshooting

**Magic link not arriving?**
- Check spam folder
- Wait a few minutes
- Try a different email

**Build errors?**
```bash
rm -rf .next node_modules
npm install
npm run build
```

**Database errors?**
- Make sure you ran the DDL.sql script
- Check that RLS is enabled on all tables

## Need More Help?

- Full setup guide: [SETUP_GUIDE.md](SETUP_GUIDE.md)
- Deployment guide: [DEPLOYMENT.md](DEPLOYMENT.md)
- Project documentation: [README.md](README.md)

## Key Features to Try

✅ Claim coins (they accumulate while you're away!)  
✅ Send friend requests  
✅ Accept friend requests  
✅ Send gifts to friends  
✅ Check your inventory  
✅ View gift history  

Enjoy building your coin empire! 🪙

