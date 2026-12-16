-- ============================================================================
-- VELVET SEAL — PERMANENT ADMIN AUTHENTICATION & DATA RETENTION MIGRATION
-- ============================================================================
-- SAFE & NON-DESTRUCTIVE:
--   - Does NOT drop, truncate, or reset any existing tables or storage buckets.
--   - Preserves all existing admin accounts in auth.users & public.admin_users.
--   - Preserves all existing wedding_settings, events, stories, and gallery rows.
--
-- HOW TO RUN:
--   Open Supabase Dashboard -> SQL Editor -> New Query -> Paste & Run.
-- ============================================================================

begin;

-- 1. Safe boolean check: returns TRUE once any administrator exists.
--    Never exposes admin emails, IDs, or personal records to public visitors.
create or replace function public.has_admin_account()
returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (select 1 from public.admin_users);
$$;

grant execute on function public.has_admin_account() to anon, authenticated;

-- 2. Atomic one-time first-admin registration helper.
--    Permanently refuses execution once at least 1 administrator exists.
create or replace function public.claim_first_admin(
  p_user_id uuid default auth.uid(),
  p_email text default null
)
returns boolean
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_count integer;
  v_uid uuid;
  v_email text;
begin
  -- Serialize concurrent setup attempts
  perform pg_advisory_xact_lock(88421001);

  select count(*) into v_count from public.admin_users;
  if v_count > 0 then
    raise exception 'Administrator account already exists. Public registration is permanently disabled.';
  end if;

  v_uid := coalesce(auth.uid(), p_user_id);
  if v_uid is null then
    raise exception 'Authenticated user ID is required to register the first administrator.';
  end if;

  select u.email into v_email
  from auth.users u
  where u.id = v_uid;

  if v_email is null then
    raise exception 'Account not found in Supabase Auth.';
  end if;

  if p_email is not null and lower(trim(p_email)) <> lower(trim(v_email)) then
    raise exception 'Administrator email mismatch.';
  end if;

  insert into public.admin_users (id, email, role)
  values (v_uid, lower(trim(v_email)), 'super_admin');

  return true;
end;
$$;

grant execute on function public.claim_first_admin(uuid, text) to anon, authenticated;

-- 3. Harden RLS policies without modifying or removing stored data
drop policy if exists "Admins view own row" on public.admin_users;
create policy "Admins view own row" on public.admin_users
  for select using (auth.uid() = id);

drop policy if exists "Admins update own email" on public.admin_users;
create policy "Admins update own email" on public.admin_users
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Public read latest published version" on public.published_versions;
drop policy if exists "Admins manage published_versions" on public.published_versions;
create policy "Admins manage published_versions" on public.published_versions
  for all using (public.is_authorized_admin())
  with check (public.is_authorized_admin());

drop policy if exists "Admins manage wedding_settings" on public.wedding_settings;
create policy "Admins manage wedding_settings" on public.wedding_settings
  for all using (public.is_authorized_admin())
  with check (public.is_authorized_admin());

drop policy if exists "Admins manage couple_details" on public.couple_details;
create policy "Admins manage couple_details" on public.couple_details
  for all using (public.is_authorized_admin())
  with check (public.is_authorized_admin());

drop policy if exists "Admins manage website_sections" on public.website_sections;
create policy "Admins manage website_sections" on public.website_sections
  for all using (public.is_authorized_admin())
  with check (public.is_authorized_admin());

drop policy if exists "Admins manage wedding_events" on public.wedding_events;
create policy "Admins manage wedding_events" on public.wedding_events
  for all using (public.is_authorized_admin())
  with check (public.is_authorized_admin());

drop policy if exists "Admins manage couple_story" on public.couple_story;
create policy "Admins manage couple_story" on public.couple_story
  for all using (public.is_authorized_admin())
  with check (public.is_authorized_admin());

drop policy if exists "Admins manage gallery_images" on public.gallery_images;
create policy "Admins manage gallery_images" on public.gallery_images
  for all using (public.is_authorized_admin())
  with check (public.is_authorized_admin());

drop policy if exists "Admins manage theme_settings" on public.theme_settings;
create policy "Admins manage theme_settings" on public.theme_settings
  for all using (public.is_authorized_admin())
  with check (public.is_authorized_admin());

drop policy if exists "Admins manage animation_settings" on public.animation_settings;
create policy "Admins manage animation_settings" on public.animation_settings
  for all using (public.is_authorized_admin())
  with check (public.is_authorized_admin());

drop policy if exists "Admins manage music_settings" on public.music_settings;
create policy "Admins manage music_settings" on public.music_settings
  for all using (public.is_authorized_admin())
  with check (public.is_authorized_admin());

-- 4. Ensure default version on fresh wedding_settings rows is 0 and public view only shows published content
alter table public.wedding_settings
  alter column published_version_number set default 0;

create or replace view public.public_wedding_site as
select
  published_payload as content,
  published_version_number as version_number,
  last_published_at
from public.wedding_settings
where id = 'primary' and published_version_number > 0;

grant select on public.public_wedding_site to anon, authenticated;

-- 5. Ensure wedding-media storage bucket exists without replacing existing bucket or objects
insert into storage.buckets (id, name, public)
values ('wedding-media', 'wedding-media', true)
on conflict (id) do nothing;

commit;
