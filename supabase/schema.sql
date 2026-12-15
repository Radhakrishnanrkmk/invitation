-- ============================================================================
-- VELVET SEAL — LUXURY WEDDING INVITATION CMS
-- Complete Supabase PostgreSQL Schema, Storage & Row Level Security (RLS)
-- ============================================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. Authorized Admin Users
create table if not exists public.admin_users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  role text not null default 'admin' check (role in ('admin', 'super_admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Helper function to check authorized administrator status
create or replace function public.is_authorized_admin()
returns boolean
language sql
security definer
stable
as $$
  select exists (
    select 1 from public.admin_users where id = auth.uid()
  );
$$;

-- 2. Master Wedding Settings (Draft & Published bilingual payloads + section visibility)
create table if not exists public.wedding_settings (
  id text primary key default 'primary',
  draft_payload jsonb not null,
  published_payload jsonb not null,
  draft_translations_ta jsonb,
  published_translations_ta jsonb,
  section_visibility jsonb not null default '[]'::jsonb,
  has_unpublished_changes boolean not null default false,
  published_version_number integer not null default 0,
  last_draft_saved_at timestamptz not null default now(),
  last_published_at timestamptz not null default now(),
  updated_by uuid references public.admin_users(id),
  created_at timestamptz not null default now()
);

-- 3. Couple Details (Normalized bilingual mirror for relational queries)
create table if not exists public.couple_details (
  id text primary key default 'primary',
  status text not null default 'published' check (status in ('draft', 'published')),
  lang text not null default 'en' check (lang in ('en', 'ta')),
  bride_name text not null,
  groom_name text not null,
  bride_parents text,
  groom_parents text,
  couple_initials text not null,
  invitation_heading text not null,
  couple_description text,
  closing_message text,
  updated_at timestamptz not null default now()
);

-- 4. Website Sections & Granular Visibility Manager
create table if not exists public.website_sections (
  id text primary key,
  status text not null default 'published' check (status in ('draft', 'published')),
  label text not null,
  kind text not null default 'section' check (kind in ('section', 'feature')),
  enabled boolean not null default true,
  sort_order integer not null default 0,
  updated_at timestamptz not null default now()
);

-- 5. Wedding Events & Sacred Ceremonies
create table if not exists public.wedding_events (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'published' check (status in ('draft', 'published')),
  day_label text not null,
  title text not null,
  event_date text not null,
  event_time text not null,
  venue_name text not null,
  venue_address text,
  description text,
  image_url text,
  map_url text,
  atmosphere text not null default 'daylight',
  schedule jsonb not null default '[]'::jsonb,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Couple Story Entries
create table if not exists public.couple_story (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'published' check (status in ('draft', 'published')),
  title text not null,
  milestone_date text,
  caption text not null,
  image_url text not null,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. Gallery Images
create table if not exists public.gallery_images (
  id uuid primary key default gen_random_uuid(),
  status text not null default 'published' check (status in ('draft', 'published')),
  image_url text not null,
  caption text,
  category text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);

-- 8. Theme Settings
create table if not exists public.theme_settings (
  id text primary key default 'primary',
  status text not null default 'published' check (status in ('draft', 'published')),
  background_color text not null,
  primary_color text not null,
  secondary_color text not null,
  accent_color text not null,
  typography jsonb not null,
  button_style text not null default 'pill',
  updated_at timestamptz not null default now()
);

-- 9. Animation Settings
create table if not exists public.animation_settings (
  id text primary key default 'primary',
  status text not null default 'published' check (status in ('draft', 'published')),
  enable_opening_envelope boolean not null default true,
  enable_butterflies boolean not null default true,
  enable_falling_petals boolean not null default true,
  enable_three_effects boolean not null default true,
  enable_parallax boolean not null default true,
  intensity text not null default 'balanced',
  updated_at timestamptz not null default now()
);

-- 10. Music Settings
create table if not exists public.music_settings (
  id text primary key default 'primary',
  status text not null default 'published' check (status in ('draft', 'published')),
  enabled boolean not null default true,
  preset text not null default 'ambient_harp',
  custom_audio_url text,
  track_label text,
  volume numeric(3,2) not null default 0.45,
  updated_at timestamptz not null default now()
);

-- 11. Published Version History (Immutable Snapshots)
create table if not exists public.published_versions (
  id uuid primary key default gen_random_uuid(),
  version_number integer not null,
  published_at timestamptz not null default now(),
  published_by text not null,
  note text,
  content jsonb not null
);

-- Public Safe View: Exposes ONLY Published Content to Anonymous Visitors
create or replace view public.public_wedding_site as
select
  published_payload as content,
  published_version_number as version_number,
  last_published_at
from public.wedding_settings
where id = 'primary' and published_version_number > 0;

grant select on public.public_wedding_site to anon, authenticated;

-- 12. Admin Supabase Connection Audit Log (Non-secret metadata only; never stores API keys)
create table if not exists public.supabase_connection_audit (
  id uuid primary key default gen_random_uuid(),
  project_name text not null,
  project_url text not null,
  description text,
  connection_status text not null,
  tested_at timestamptz not null default now(),
  updated_by uuid references public.admin_users(id),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- ROW LEVEL SECURITY (RLS)
-- ============================================================================
alter table public.admin_users enable row level security;
alter table public.wedding_settings enable row level security;
alter table public.couple_details enable row level security;
alter table public.website_sections enable row level security;
alter table public.wedding_events enable row level security;
alter table public.couple_story enable row level security;
alter table public.gallery_images enable row level security;
alter table public.theme_settings enable row level security;
alter table public.animation_settings enable row level security;
alter table public.music_settings enable row level security;
alter table public.published_versions enable row level security;
alter table public.supabase_connection_audit enable row level security;

-- Public read access STRICTLY limited to published rows
create policy "Public read published couple" on public.couple_details for select using (status = 'published');
create policy "Public read published sections" on public.website_sections for select using (status = 'published');
create policy "Public read published events" on public.wedding_events for select using (status = 'published');
create policy "Public read published story" on public.couple_story for select using (status = 'published');
create policy "Public read published gallery" on public.gallery_images for select using (status = 'published');
create policy "Public read published theme" on public.theme_settings for select using (status = 'published');
create policy "Public read published animations" on public.animation_settings for select using (status = 'published');
create policy "Public read published music" on public.music_settings for select using (status = 'published');
create policy "Public read latest published version" on public.published_versions for select using (true);

-- Admin full access policies
create policy "Admins view own row" on public.admin_users for select using (auth.uid() = id);
create policy "Admins manage wedding_settings" on public.wedding_settings for all using (public.is_authorized_admin());
create policy "Admins manage couple_details" on public.couple_details for all using (public.is_authorized_admin());
create policy "Admins manage website_sections" on public.website_sections for all using (public.is_authorized_admin());
create policy "Admins manage wedding_events" on public.wedding_events for all using (public.is_authorized_admin());
create policy "Admins manage couple_story" on public.couple_story for all using (public.is_authorized_admin());
create policy "Admins manage gallery_images" on public.gallery_images for all using (public.is_authorized_admin());
create policy "Admins manage theme_settings" on public.theme_settings for all using (public.is_authorized_admin());
create policy "Admins manage animation_settings" on public.animation_settings for all using (public.is_authorized_admin());
create policy "Admins manage music_settings" on public.music_settings for all using (public.is_authorized_admin());
create policy "Admins manage published_versions" on public.published_versions for all using (public.is_authorized_admin());
create policy "Admins manage connection audit" on public.supabase_connection_audit for all using (public.is_authorized_admin());

-- ============================================================================
-- SUPABASE STORAGE BUCKET FOR WEDDING MEDIA
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('wedding-media', 'wedding-media', true)
on conflict (id) do nothing;

create policy "Public view wedding media"
on storage.objects for select
using (bucket_id = 'wedding-media');

create policy "Admins upload wedding media"
on storage.objects for insert
with check (bucket_id = 'wedding-media' and public.is_authorized_admin());

create policy "Admins update wedding media"
on storage.objects for update
using (bucket_id = 'wedding-media' and public.is_authorized_admin());

create policy "Admins delete wedding media"
on storage.objects for delete
using (bucket_id = 'wedding-media' and public.is_authorized_admin());
