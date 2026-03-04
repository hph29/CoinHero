# CoinHero - Idle Incremental Game

A modern idle/incremental game built with Next.js 15, TypeScript, Supabase, and shadcn/ui.

## Features

- 🪙 **Idle Coin Generation**: Earn coins automatically based on your coin rate per second
- 🔐 **Authentication**: Email magic link and Google OAuth via Supabase Auth
- 👥 **Social Features**: Friend system with friend requests and acceptance
- 🎁 **Gift System**: Send gifts (coins) to your friends
- 📦 **Inventory Management**: Track your items and gift history
- ⚡ **Real-time Updates**: Live coin accumulation without page refresh
- 🎨 **Modern UI**: Beautiful interface with shadcn/ui components
- 🔒 **Secure**: Row Level Security (RLS) policies and server-side validation

## Tech Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript (strict mode)
- **Database**: Supabase (PostgreSQL)
- **Authentication**: Supabase Auth
- **UI Components**: shadcn/ui
- **Styling**: Tailwind CSS
- **Form Validation**: react-hook-form + zod

## Prerequisites

- Node.js 18+ and npm
- A Supabase account and project

## Setup Instructions

### 1. Clone the Repository

```bash
git clone <your-repo-url>
cd CoinHero
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Set Up Supabase

1. Go to [Supabase](https://supabase.com) and create a new project
2. Once your project is ready, go to the SQL Editor
3. Run the SQL script from `database_info/DDL.sql` to create all tables, functions, and RLS policies

### 4. Configure Environment Variables

1. Copy `.env.local.example` to `.env.local`:
   ```bash
   cp .env.local.example .env.local
   ```

2. Get your Supabase credentials:
   - Go to your Supabase project dashboard
   - Navigate to **Project Settings** > **API**
   - Copy the **Project URL** and **anon/public key**

3. Update `.env.local` with your credentials:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=your_project_url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
   ```

### 5. Configure Authentication Providers

#### Email Magic Link (Already Configured)
Email authentication works out of the box with Supabase.

#### Google OAuth (Optional)

1. Go to your Supabase dashboard
2. Navigate to **Authentication** > **Providers**
3. Enable Google provider
4. Follow Supabase's instructions to set up Google OAuth:
   - Create a Google Cloud project
   - Configure OAuth consent screen
   - Create OAuth 2.0 credentials
   - Add authorized redirect URIs
5. Add the Client ID and Secret to Supabase

### 6. Run the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
CoinHero/
├── app/
│   ├── (auth)/
│   │   ├── login/page.tsx          # Login page
│   │   └── signup/page.tsx         # Signup page
│   ├── (game)/
│   │   ├── layout.tsx              # Protected game layout
│   │   ├── page.tsx                # Main dashboard
│   │   ├── friends/page.tsx        # Friends management
│   │   └── inventory/page.tsx      # Inventory & gifts
│   ├── auth/callback/route.ts      # OAuth callback handler
│   ├── globals.css                 # Global styles
│   └── layout.tsx                  # Root layout
├── components/
│   └── ui/                         # shadcn/ui components
├── lib/
│   ├── supabase/
│   │   ├── client.ts               # Client-side Supabase
│   │   ├── server.ts               # Server-side Supabase
│   │   └── middleware.ts           # Middleware Supabase
│   ├── types.ts                    # TypeScript types
│   └── utils.ts                    # Utility functions
├── middleware.ts                   # Next.js middleware
└── database_info/
    └── DDL.sql                     # Database schema
```

## Database Schema

### Tables

- **profiles**: User profile information (display_name, avatar_url)
- **user_state**: Game state (coins, coin_rate_per_sec, last_claim_at)
- **friends**: Friend relationships with status (pending/accepted)
- **inventory**: User's items/gifts
- **gift_transactions**: Gift transaction history

### RPC Functions

- `claim_coins()`: Claims accumulated coins based on time elapsed
- `send_gift(p_to_user_id, p_gift_id, p_qty, p_receiver_coin_bonus)`: Sends a gift to a friend

## Key Features Explained

### Coin Claiming System

Coins accumulate based on the formula:
```
earned_coins = floor((current_time - last_claim_time) * coin_rate_per_sec)
```

The claim button calculates offline earnings and updates the database atomically.

### Friend System

- Users can send friend requests using the recipient's user ID
- Recipients can accept or reject requests
- Only accepted friends can send gifts to each other
- Bidirectional friendship support (either party can initiate)

### Gift System

- Gifts are sent through the `send_gift` RPC function
- Atomic transactions ensure inventory is properly deducted
- Recipients receive coin bonuses when gifts are sent
- Full transaction history is maintained

## Security Features

- ✅ Row Level Security (RLS) on all tables
- ✅ Server-side session verification
- ✅ Protected routes via middleware
- ✅ Atomic database transactions
- ✅ Input validation and sanitization
- ✅ httpOnly cookies for session management

## Deployment

### Deploy to Vercel

1. Push your code to GitHub
2. Go to [Vercel](https://vercel.com)
3. Import your repository
4. Add environment variables:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. Deploy!

### Environment Variables for Production

Make sure to set these in your deployment platform:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## Development Tips

### Adding New Gift Types

1. Users need items in their inventory to send gifts
2. To add test items, insert into the `inventory` table:
   ```sql
   INSERT INTO inventory (user_id, gift_id, qty)
   VALUES ('user-uuid', 'coin_bag', 10);
   ```

### Testing Friend Requests

1. Create multiple accounts
2. Get user IDs from the Supabase Auth dashboard
3. Use the "Add Friend" tab to send requests

## Troubleshooting

### "Not authenticated" errors
- Make sure you're logged in
- Check that your session hasn't expired
- Verify environment variables are set correctly

### Friend requests not working
- Ensure both users exist in the `profiles` table
- Check that you're using the correct user ID (UUID format)
- Verify RLS policies are enabled

### Gifts failing to send
- Ensure you have items in your inventory
- Verify you're friends with the recipient (status = 'accepted')
- Check that you have sufficient quantity

## License

MIT

## Support

For issues and questions, please open an issue on GitHub.

