# 🚀 Get Started with CoinHero

## ⚠️ IMPORTANT: You Need Your Supabase Anon Key!

The `.env.local` file is already created, but you need to add your Supabase anon key.

### How to Get Your Anon Key

1. **Go to Supabase Dashboard**
   - Visit: https://app.supabase.com
   - Sign in to your account
   - Select your project (or create one if you haven't)

2. **Navigate to API Settings**
   - Click the **Settings** icon (⚙️) in the left sidebar
   - Click **API** in the settings menu

3. **Copy Your Anon Key**
   - Look for the section "Project API keys"
   - Find the key labeled `anon` `public`
   - Click the copy icon to copy the key
   - It will look like: `eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...`

4. **Update .env.local**
   - Open `.env.local` in your project root
   - Replace `YOUR_SUPABASE_ANON_KEY_HERE` with your actual key
   - Save the file

### Your .env.local Should Look Like This:

```env
NEXT_PUBLIC_SUPABASE_URL=https://iqtskqeqbrwglowhprpz.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlxdHNrcWVxYnJ3Z2xvd2hwcnB6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE2ODk1MjQwMDAsImV4cCI6MjAwNTEwMDAwMH0.YOUR_ACTUAL_KEY_HERE
```

## 📋 Quick Setup Checklist

- [ ] Get Supabase anon key from dashboard
- [ ] Update `.env.local` with your anon key
- [ ] Run database migration (`database_info/DDL.sql` in Supabase SQL Editor)
- [ ] Run `npm install`
- [ ] Run `npm run dev`
- [ ] Open http://localhost:3000
- [ ] Sign up and start playing!

## 📚 Documentation

Choose your path:

### 🏃 I Want to Start Quickly (5 minutes)
→ Read [QUICKSTART.md](QUICKSTART.md)

### 📖 I Want Detailed Instructions
→ Read [SETUP_GUIDE.md](SETUP_GUIDE.md)

### 🚀 I Want to Deploy to Production
→ Read [DEPLOYMENT.md](DEPLOYMENT.md)

### 📊 I Want to Understand the Project
→ Read [README.md](README.md) and [PROJECT_SUMMARY.md](PROJECT_SUMMARY.md)

## 🆘 Common Issues

### "Module not found" errors
```bash
npm install
```

### "Not authenticated" errors
- Make sure you updated `.env.local` with your actual anon key
- Restart the dev server after updating `.env.local`

### Magic link not arriving
- Check spam folder
- Wait a few minutes
- Make sure you ran the database migration

### Database errors
- Make sure you ran the `DDL.sql` script in Supabase SQL Editor
- Check that all tables were created successfully

## 🎯 What You're Building

CoinHero is an idle/incremental game with:
- 🪙 Real-time coin accumulation
- 👥 Friend system
- 🎁 Gift sending
- 📦 Inventory management
- 🔐 Secure authentication

## 💡 Pro Tips

1. **Use the Supabase Dashboard** to view your data in real-time
2. **Check the SQL Editor** for helpful queries in `database_info/seed_data.sql`
3. **Open Browser DevTools** to see any errors
4. **Read the comments** in the code to understand how it works

## 🎮 Ready to Play?

Once you have your anon key set up:

```bash
npm install
npm run dev
```

Then visit http://localhost:3000 and create your account!

---

**Need help?** Check the documentation files or open an issue on GitHub.

**Happy gaming!** 🎮🪙

