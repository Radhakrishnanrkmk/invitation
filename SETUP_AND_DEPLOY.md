# Render & Supabase Deployment Guide

This guide explains how to host your wedding invitation and CMS website on **Render** (render.com) with **Supabase** backend persistence.

---

## 1. Quick Deploy on Render (Recommended)

This repository includes a `render.yaml` Blueprint file, enabling seamless full-stack deployment (Node.js + Express + Vite SPA frontend).

### Option A: 1-Click Blueprint Deployment (Easiest)
1. Push your repository to **GitHub** or **GitLab**.
2. Log in to [Render Dashboard](https://dashboard.render.com).
3. Click **New +** → **Blueprint**.
4. Connect your repository. Render automatically reads `render.yaml`.
5. Enter your environment variables (see Section 3 below).
6. Click **Apply**. Render will install dependencies, build the Vite frontend (`dist`), and start the production web service!

### Option B: Manual Web Service Setup on Render
1. In [Render Dashboard](https://dashboard.render.com), click **New +** → **Web Service**.
2. Select your repository.
3. Configure the settings:
   - **Name**: `wedding-invitation-cms` (or your preferred name)
   - **Language / Runtime**: `Node`
   - **Region**: Choose closest to you (e.g. `Oregon (US West)` or `Frankfurt (EU)`)
   - **Branch**: `main`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Instance Type**: `Free` (or higher)
4. Under **Environment Variables**, add the variables listed in Section 3.
5. Click **Create Web Service**.

---

## 2. Setting Up Supabase Database & Auth

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in Supabase:
   - For a brand-new project: run `supabase/schema.sql`.
   - For an existing project: run `supabase/migration_permanent_auth.sql` (100% non-destructive; keeps all existing data intact).
   This creates all required tables (`wedding_settings`, `wedding_events`, `couple_details`, etc.), the one-time admin setup RPCs (`has_admin_account`, `claim_first_admin`), and the `wedding-media` storage bucket.
3. In **Supabase Dashboard → Authentication → URL Configuration**:
   - **Site URL**: Set to your Render URL (e.g. `https://wedding-invitation-cms.onrender.com`).
   - **Redirect URLs**: Add:
     - `https://wedding-invitation-cms.onrender.com/admin`
     - `https://wedding-invitation-cms.onrender.com`
     - `http://localhost:3000/admin` (for local development)
4. Once your Render service is live, visit `https://your-service.onrender.com/admin` to complete the one-time **Permanent Admin Setup**. Once registered, registration automatically locks permanently.

---

## 3. Render Environment Variables

In your Render service dashboard under **Environment Variables**, add:

| Variable | Value | Description |
|---|---|---|
| `NODE_ENV` | `production` | Enables production mode and serves built SPA |
| `VITE_SUPABASE_URL` | `https://your-project.supabase.co` | Your Supabase project URL |
| `VITE_SUPABASE_ANON_KEY` | `sb_publishable_...` (or anon key) | Your Supabase publishable API key |
| `SESSION_SECRET` | *(32+ random characters)* | Used for cryptographic session security |
| `CONFIG_ENCRYPTION_KEY` | *(32+ random characters)* | Encrypts runtime configuration overrides |
| `ADMIN_EMAIL` | *(optional)* | Hardcoded admin email fallback |
| `ADMIN_PASSWORD` | *(optional)* | Hardcoded admin password fallback |

> **Note on Port**: Render automatically provides `PORT` (default 10000). The application reads `process.env.PORT` and binds to `0.0.0.0` automatically.

---

## 4. Alternative: Render Static Site (Client-Only SPA)

If you prefer to host only the static frontend on Render and connect directly to Supabase from the browser:

1. Click **New +** → **Static Site**.
2. **Build Command**: `npm run build`
3. **Publish Directory**: `dist`
4. In **Redirects/Rewrites**:
   - **Type**: `Rewrite`
   - **Source**: `/*`
   - **Destination**: `/index.html`
5. Under **Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
6. Click **Create Static Site**.

---

## 5. Alternative: Deploying to Vercel

If you ever wish to deploy to Vercel instead:
1. Import repository into Vercel (`Preset: Vite`, `Build: npm run build`, `Output: dist`).
2. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in **Vercel → Settings → Environment Variables**.
3. `vercel.json` will automatically route SPA routes to `index.html`.

