# Deployment Guide

This guide will help you deploy CoinHero to production.

## Prerequisites

- A Supabase project with the database schema set up
- A Vercel account (or another hosting platform)
- Your Supabase credentials

## Step 1: Prepare Your Supabase Project

### 1.1 Run Database Migrations

Make sure you've run the SQL script from `database_info/DDL.sql` in your Supabase SQL Editor.

### 1.2 Configure Authentication

1. Go to **Authentication** > **URL Configuration** in Supabase
2. Add your production URL to **Site URL**
3. Add your production URL to **Redirect URLs**:
   - `https://yourdomain.com/auth/callback`
   - `https://yourdomain.com/**` (wildcard for all routes)

### 1.3 Enable Email Templates (Optional)

Customize your magic link email templates in **Authentication** > **Email Templates**

### 1.4 Set Up Google OAuth (Optional)

1. Go to **Authentication** > **Providers**
2. Enable Google
3. Add your Google OAuth credentials
4. Add authorized redirect URIs in Google Cloud Console:
   - `https://iqtskqeqbrwglowhprpz.supabase.co/auth/v1/callback`

## Step 2: Deploy to Vercel

### 2.1 Push to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin <your-github-repo-url>
git push -u origin main
```

### 2.2 Import to Vercel

1. Go to [vercel.com](https://vercel.com)
2. Click "New Project"
3. Import your GitHub repository
4. Configure your project:
   - **Framework Preset**: Next.js
   - **Root Directory**: ./
   - **Build Command**: `npm run build`
   - **Output Directory**: .next

### 2.3 Add Environment Variables

In Vercel project settings, add these environment variables:

```env
NEXT_PUBLIC_SUPABASE_URL=https://iqtskqeqbrwglowhprpz.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key_here
```

To get your anon key:
1. Go to Supabase Dashboard
2. Navigate to **Project Settings** > **API**
3. Copy the **anon/public** key

### 2.4 Deploy

Click "Deploy" and wait for the build to complete.

## Step 3: Post-Deployment Configuration

### 3.1 Update Supabase Redirect URLs

1. Go to your Supabase project
2. Navigate to **Authentication** > **URL Configuration**
3. Update the redirect URLs to include your Vercel domain:
   - Site URL: `https://your-app.vercel.app`
   - Redirect URLs: `https://your-app.vercel.app/**`

### 3.2 Test Authentication

1. Visit your deployed app
2. Try signing up with email
3. Check your email for the magic link
4. Test Google OAuth if configured

### 3.3 Verify Database Connections

1. Sign up for a new account
2. Check that the profile and user_state are created automatically
3. Test claiming coins
4. Test friend requests and gifts

## Step 4: Custom Domain (Optional)

### 4.1 Add Domain in Vercel

1. Go to your project settings in Vercel
2. Navigate to **Domains**
3. Add your custom domain
4. Follow DNS configuration instructions

### 4.2 Update Supabase URLs

Update the redirect URLs in Supabase to include your custom domain.

## Troubleshooting

### Build Failures

**Error: Module not found**
- Run `npm install` locally to ensure all dependencies are in package.json
- Check that all imports are correct

**TypeScript errors**
- Run `npm run build` locally to catch errors before deploying
- Fix any type errors

### Authentication Issues

**Magic link not working**
- Verify redirect URLs in Supabase include your production domain
- Check email templates are configured correctly
- Ensure SMTP settings are correct in Supabase

**Google OAuth failing**
- Verify Google OAuth credentials in Supabase
- Check authorized redirect URIs in Google Cloud Console
- Ensure the callback URL matches exactly

### Database Connection Issues

**RLS policy errors**
- Verify all RLS policies are enabled
- Check that the anon key has proper permissions
- Test queries in Supabase SQL Editor

**Function not found errors**
- Ensure all RPC functions are created in the database
- Verify function permissions with `GRANT EXECUTE`

## Performance Optimization

### Enable Caching

Add these headers in `next.config.ts`:

```typescript
const nextConfig = {
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=3600, must-revalidate',
          },
        ],
      },
    ];
  },
};
```

### Database Indexes

The DDL.sql already includes necessary indexes, but monitor query performance in Supabase.

### Enable Supabase Connection Pooling

For production, consider enabling connection pooling in Supabase project settings.

## Monitoring

### Vercel Analytics

Enable Vercel Analytics in your project settings for performance monitoring.

### Supabase Logs

Monitor database queries and errors in Supabase Dashboard > Logs.

### Error Tracking

Consider adding error tracking:
- Sentry
- LogRocket
- Datadog

## Security Checklist

- ✅ Environment variables are set correctly
- ✅ RLS policies are enabled on all tables
- ✅ Anon key is used (not service role key)
- ✅ HTTPS is enforced
- ✅ Redirect URLs are properly configured
- ✅ Rate limiting is considered for API routes

## Scaling Considerations

### Database

- Monitor connection pool usage
- Add indexes for frequently queried columns
- Consider read replicas for high traffic

### Application

- Use Vercel's Edge Functions for global distribution
- Implement caching strategies
- Consider CDN for static assets

## Backup Strategy

### Database Backups

Supabase automatically backs up your database. Configure backup retention in project settings.

### Code Backups

- Keep your GitHub repository up to date
- Tag releases for easy rollback
- Document major changes

## Support

For deployment issues:
- Check Vercel deployment logs
- Review Supabase logs
- Consult Next.js documentation
- Open an issue on GitHub

## Next Steps

After successful deployment:
1. Set up monitoring and alerts
2. Configure custom domain
3. Add analytics
4. Implement error tracking
5. Set up CI/CD pipeline
6. Create staging environment

