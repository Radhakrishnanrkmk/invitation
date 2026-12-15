-- ============================================================================
-- VELVET SEAL — SAFE DEMO DATA CLEANUP SCRIPT (SUPABASE)
-- ============================================================================
-- PURPOSE:
--   Removes ONLY sample / demo wedding content records from wedding content
--   tables so the website and Admin CMS start completely clean and empty.
--
-- STRICTLY PRESERVED (UNTOUCHED):
--   - auth.users (Supabase Authentication accounts)
--   - public.admin_users (Administrator authorization table)
--   - public.supabase_connection_audit (Connection audit metadata)
--   - All database tables, columns, functions, RLS policies, and storage buckets
--
-- HOW TO RUN:
--   Open Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run.
-- ============================================================================

begin;

-- 1. Remove sample / demo wedding content records from all CMS content tables
delete from public.wedding_settings;
delete from public.couple_details;
delete from public.website_sections;
delete from public.wedding_events;
delete from public.couple_story;
delete from public.gallery_images;
delete from public.theme_settings;
delete from public.animation_settings;
delete from public.music_settings;
delete from public.published_versions;

-- 2. Ensure the public safe view never exposes unpublished drafts (version 0)
create or replace view public.public_wedding_site as
select
  published_payload as content,
  published_version_number as version_number,
  last_published_at
from public.wedding_settings
where id = 'primary' and published_version_number > 0;

grant select on public.public_wedding_site to anon, authenticated;

commit;
