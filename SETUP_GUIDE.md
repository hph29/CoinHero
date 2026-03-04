# CoinHero Setup Guide

This guide will walk you through setting up CoinHero from scratch.

## Step 1: Get Your Supabase Credentials

### 1.1 Access Your Supabase Project

1. Go to [https://app.supabase.com](https://app.supabase.com)
2. Sign in or create an account
3. Open your CoinHero project (or create a new one)

### 1.2 Get Your Project URL and Anon Key

1. In your Supabase dashboard, click on the **Settings** icon (gear icon) in the left sidebar
2. Click on **API** in the settings menu
3. You'll see two important values:

   **Project URL:**
   ```
   https://iqtskqeqbrwglowhprpz.supabase.co
   ```

   **Project API keys:**
   - Find the `anon` `public` key (NOT the `service_role` key)
   - Click the copy icon to copy it

### 1.3 Update Your .env.local File

1. Open the `.env.local` file in your project root
2. Replace `YOUR_SUPABASE_ANON_KEY_HERE` with the anon key you just copied:

```env
NEXT_PUBLIC_SUPABASE_URL=https://iqtskqeqbrwglowhprpz.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

## Step 2: Set Up the Database

### 2.1 Run the Database Schema

1. In your Supabase dashboard, click on the **SQL Editor** icon in the left sidebar
2. Click **New Query**
3. Open the file `database_info/DDL.sql` from this project
4. Copy all the contents
5. Paste into the Supabase SQL Editor
6. Click **Run** (or press Ctrl/Cmd + Enter)

You should see a success message. This creates:
- All database tables (profiles, user_state, friends, inventory, gift_transactions)
- RLS policies for security
- RPC functions (claim_coins, send_gift)
- Triggers for auto-provisioning users

### 2.2 Verify the Setup

Run this query in the SQL Editor to verify tables were created:

```sql
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public'
ORDER BY table_name;
```

You should see:
- friends
- gift_transactions
- inventory
- profiles
- user_state

## Step 3: Configure Authentication

### 3.1 Enable Email Authentication

Email authentication is enabled by default in Supabase. No additional configuration needed!

### 3.2 Configure Email Settings (Optional)

For production, you may want to use a custom SMTP server:

1. Go to **Authentication** > **Settings** in Supabase
2. Scroll to **SMTP Settings**
3. Configure your email provider (SendGrid, Mailgun, etc.)

For development, Supabase's default email service works fine.

### 3.3 Set Up Google OAuth (Optional)

1. Go to **Authentication** > **Providers** in Supabase
2. Find **Google** and click to expand
3. Toggle **Enable Sign in with Google**
4. Follow the instructions to:
   - Create a Google Cloud project
   - Set up OAuth consent screen
   - Create OAuth 2.0 credentials
   - Add the callback URL: `https://iqtskqeqbrwglowhprpz.supabase.co/auth/v1/callback`
5. Paste your Google Client ID and Client Secret
6. Click **Save**

## Step 4: Install and Run the Application

### 4.1 Install Dependencies

```bash
npm install
```

### 4.2 Start the Development Server

```bash
npm run dev
```

### 4.3 Open the Application

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Step 5: Create Your First Account

### 5.1 Sign Up

1. Click **Sign up** or navigate to `/signup`
2. Enter your display name and email
3. Click **Send Magic Link**
4. Check your email for the magic link
5. Click the link to complete signup

### 5.2 Verify Your Account

After clicking the magic link, you should be redirected to the game dashboard.

## Step 6: Test the Features

### 6.1 Test Coin Claiming

1. Wait a few seconds (coins accumulate automatically)
2. Click the **Claim Coins** button
3. You should see your coins increase

### 6.2 Add Test Inventory (Optional)

To test the gift system, you need items in your inventory:

1. Get your user ID:
   - Go to Supabase Dashboard > **Authentication** > **Users**
   - Copy your user ID (UUID)

2. Run this in the SQL Editor (replace `YOUR_USER_ID` with your actual ID):

```sql
INSERT INTO public.inventory (user_id, gift_id, qty)
VALUES 
  ('YOUR_USER_ID', 'coin_bag', 10)
ON CONFLICT (user_id, gift_id) 
DO UPDATE SET qty = inventory.qty + EXCLUDED.qty;
```

### 6.3 Test Friend System

1. Create a second account (use a different email or incognito mode)
2. Get the second user's ID from Supabase Dashboard
3. In the first account, go to **Friends** > **Add Friend**
4. Enter the second user's ID
5. Click **Send Request**
6. Log in as the second user
7. Go to **Friends** > **Requests**
8. Accept the friend request

### 6.4 Test Gift System

1. Make sure you have inventory items (see 6.2)
2. Make sure you're friends with another user (see 6.3)
3. Go to **Friends** tab
4. Click **Send Gift** on a friend
5. Enter the coin amount
6. Click **Send Gift**
7. Check the **Inventory** page to see the transaction

## Troubleshooting

### "Not authenticated" Error

**Problem:** You're logged in but getting authentication errors.

**Solution:**
1. Clear your browser cookies
2. Sign out and sign in again
3. Check that your `.env.local` file has the correct credentials

### Magic Link Not Arriving

**Problem:** Email with magic link doesn't arrive.

**Solutions:**
1. Check your spam folder
2. Wait a few minutes (can take up to 5 minutes)
3. Try a different email address
4. Check Supabase logs: **Authentication** > **Logs**

### Database Errors

**Problem:** Errors when claiming coins or sending gifts.

**Solutions:**
1. Verify the DDL.sql script ran successfully
2. Check RLS policies are enabled:
   ```sql
   SELECT tablename, rowsecurity 
   FROM pg_tables 
   WHERE schemaname = 'public';
   ```
   All tables should have `rowsecurity = true`

3. Verify RPC functions exist:
   ```sql
   SELECT routine_name 
   FROM information_schema.routines 
   WHERE routine_schema = 'public' 
   AND routine_type = 'FUNCTION';
   ```
   You should see `claim_coins` and `send_gift`

### Friend Request Fails

**Problem:** Can't send friend requests.

**Solutions:**
1. Make sure you're using a valid user UUID
2. Check that you're not trying to friend yourself
3. Verify the user exists in the profiles table
4. Check for existing friendship (can't send duplicate requests)

### Gift Sending Fails

**Problem:** Can't send gifts to friends.

**Solutions:**
1. Verify you have items in inventory
2. Ensure you're friends with the recipient (status = 'accepted')
3. Check that you have enough quantity
4. Verify the `send_gift` RPC function exists

## Getting User IDs for Testing

To get user IDs for testing friend requests:

1. Go to Supabase Dashboard
2. Click **Authentication** > **Users**
3. You'll see a list of all users with their IDs
4. Click the copy icon next to a user ID to copy it

Or run this SQL query:

```sql
SELECT id, email, raw_user_meta_data->>'display_name' as display_name
FROM auth.users
ORDER BY created_at DESC;
```

## Next Steps

Once everything is working:

1. Read the [README.md](README.md) for feature documentation
2. Check [DEPLOYMENT.md](DEPLOYMENT.md) for production deployment
3. Explore the code to understand how it works
4. Customize the game mechanics to your liking

## Need Help?

- Check the [README.md](README.md) for general information
- Review the [DEPLOYMENT.md](DEPLOYMENT.md) for deployment issues
- Open an issue on GitHub
- Check Supabase documentation: [https://supabase.com/docs](https://supabase.com/docs)
- Check Next.js documentation: [https://nextjs.org/docs](https://nextjs.org/docs)

## Quick Reference

### Important URLs

- **Supabase Dashboard:** https://app.supabase.com
- **Local Development:** http://localhost:3000
- **Supabase Docs:** https://supabase.com/docs

### Important Files

- `.env.local` - Environment variables
- `database_info/DDL.sql` - Database schema
- `database_info/seed_data.sql` - Test data examples
- `README.md` - Project documentation
- `DEPLOYMENT.md` - Deployment guide

### Common Commands

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linter
npm run lint
```

