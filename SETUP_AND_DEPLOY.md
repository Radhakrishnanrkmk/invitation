# Supabase & Vercel Deployment Guide

## 1. Local / Preview Mode (Zero Setup Required)
The application includes a built-in Express persistence backend (`server.ts`) that stores your Draft state, Published versions, Admin account (scrypt-hashed), uploaded media, and encrypted runtime Supabase configuration automatically. Visit `/admin` to create your administrator login and manage your invitation immediately.

## 2. Connecting Supabase via the Admin Dashboard (`/admin/supabase-settings`)
1. Create a new project at [supabase.com](https://supabase.com).
2. Open the **SQL Editor** in Supabase and run the full script in `supabase/schema.sql`. This creates all tables, the `public_wedding_site` view, Row Level Security (RLS) policies, and the `wedding-media` storage bucket.
3. In **Authentication → Users**, click **Add user → Create new user**, enter your admin email and password, and toggle **Auto Confirm User** ON. Then authorize that user in **SQL Editor**:
   ```sql
   insert into public.admin_users (id, email, role)
   select id, email, 'super_admin' from auth.users
   where email = 'admin@example.com'
   on conflict (email) do nothing;
   ```
4. Sign into `/admin` and open **Supabase Configuration** (`/admin/supabase-settings`).
5. Enter your **Project Name**, **Supabase Project URL** (`https://your-project.supabase.co`), and **Publishable Key** (`sb_publishable_...` or legacy `anon` JWT key). Never enter a `service_role` or `sb_secret_` key.
6. Click **Test Supabase Connection** to verify gateway reachability, API key authentication, required database tables, and Storage connectivity.
7. Once the live test succeeds, click **Confirm & Save Configuration** to encrypt and activate the runtime configuration on the server and re-initialize the app safely.

## 3. Server-Side Environment Variables
Add these in `.env` (for Node/Express hosting) or **Vercel → Settings → Environment Variables**:

```env
# Public client Supabase config (initial setup for Vercel static/edge builds)
VITE_SUPABASE_URL="https://your-project.supabase.co"
VITE_SUPABASE_ANON_KEY="sb_publishable_your_public_key"

# Server-side only (NEVER prefix with VITE_)
ADMIN_EMAIL="admin@example.com"
ADMIN_PASSWORD="strong-admin-password"
SESSION_SECRET="at-least-32-characters-random-secret"
CONFIG_ENCRYPTION_KEY="at-least-32-characters-encryption-secret"
```

- **Frontend code never modifies Vercel environment variables directly.** For permanent production deployments on Vercel, always configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel Project Settings.
- On Node/Express servers, setting `CONFIG_ENCRYPTION_KEY` ensures runtime Supabase configurations encrypted with AES-256-GCM persist cleanly across server restarts.

## 4. Deploying to Vercel
1. Push this repository to GitHub / GitLab.
2. Import the project in Vercel (`Framework Preset: Vite`, `Build Command: npm run build`, `Output Directory: dist`).
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in **Vercel → Settings → Environment Variables**.
4. Deploy! `vercel.json` automatically routes `/admin`, `/admin/supabase-settings`, and all SPA routes to `index.html`.
