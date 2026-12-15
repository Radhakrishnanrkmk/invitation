import {
  createEmptyWeddingContent,
  hasWeddingContent,
  hydrateWeddingContent,
} from '../data/defaultContent.ts';
import type {
  PublicSupabaseRuntimeConfig,
  SupabaseConfigSummary,
  SupabaseConnectionStatus,
  SupabaseSubStatus,
  SupabaseTestResult,
  TableCheckResult,
} from '../types/supabaseConfig.ts';
import type { CmsState, MediaAsset, PublishedVersion, WeddingContent } from '../types/wedding.ts';
import {
  maskPublishableKey,
  validateSupabasePublishableKey,
  validateSupabaseUrl,
} from '../utils/supabaseValidation.ts';
import {
  applyRuntimeSupabaseConfig,
  getActiveSupabaseRuntimeConfig,
  getSupabaseClient,
  initRuntimeSupabaseConfig,
} from './supabase.ts';

// Strictly held in memory (never localStorage or sessionStorage)
let adminToken: string | null = null;
let adminEmailCache: string | null = null;
let adminSessionProvider: 'server' | 'supabase' | null = null;

// In-memory previous config for static-host rollback when Express server is not running
let staticPreviousRuntimeConfig: PublicSupabaseRuntimeConfig | null = null;
let staticLastTestedAt: string | null = null;
let staticLastStatus: SupabaseConnectionStatus | null = null;
let staticDatabaseStatus: SupabaseSubStatus = 'Not Configured';
let staticStorageStatus: SupabaseSubStatus = 'Not Configured';
let staticDescription = '';

const PUBLISH_CHANNEL = 'velvet-seal-wedding-publish';

const REQUIRED_PUBLIC_TABLES = [
  'public_wedding_site',
  'wedding_events',
  'couple_story',
  'gallery_images',
  'website_sections',
] as const;

interface SafeJsonResult<T> {
  isJson: boolean;
  data: T | null;
}

async function safeReadJson<T>(res: Response): Promise<SafeJsonResult<T>> {
  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    return { isJson: false, data: null };
  }
  try {
    const data = (await res.json()) as T;
    return { isJson: true, data };
  } catch {
    return { isJson: false, data: null };
  }
}

export function broadcastPublishEvent(versionNumber: number): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(PUBLISH_CHANNEL);
      ch.postMessage({ type: 'PUBLISHED', versionNumber, at: Date.now() });
      ch.close();
    }
  } catch {
    // BroadcastChannel unavailable in restricted contexts
  }
}

export function broadcastSupabaseConfigChanged(): void {
  try {
    if (typeof BroadcastChannel !== 'undefined') {
      const ch = new BroadcastChannel(PUBLISH_CHANNEL);
      ch.postMessage({ type: 'SUPABASE_CONFIG_UPDATED', at: Date.now() });
      ch.close();
    }
  } catch {
    // BroadcastChannel unavailable in restricted contexts
  }
}

export function subscribePublishEvents(onPublished: () => void): () => void {
  try {
    if (typeof BroadcastChannel === 'undefined') return () => {};
    const ch = new BroadcastChannel(PUBLISH_CHANNEL);
    ch.onmessage = (event) => {
      if (event.data?.type === 'PUBLISHED') {
        onPublished();
      } else if (event.data?.type === 'SUPABASE_CONFIG_UPDATED') {
        void initRuntimeSupabaseConfig(true).then(() => onPublished());
      }
    };
    return () => ch.close();
  } catch {
    return () => {};
  }
}

export function getAdminSession(): {
  token: string | null;
  email: string | null;
  provider: 'server' | 'supabase' | null;
} {
  return { token: adminToken, email: adminEmailCache, provider: adminSessionProvider };
}

export function clearAdminSession(): void {
  const client = getSupabaseClient();
  adminToken = null;
  adminEmailCache = null;
  adminSessionProvider = null;
  if (client) {
    void client.auth.signOut();
  }
}

function authHeaders(extra: Record<string, string> = {}): HeadersInit {
  const headers: Record<string, string> = { ...extra };
  if (adminToken) {
    headers.Authorization = `Bearer ${adminToken}`;
  }
  return headers;
}

export interface PublicContentResponse {
  content: WeddingContent | null;
  versionNumber: number;
  lastPublishedAt: string;
  isPublished: boolean;
}

export async function fetchPublishedWeddingContent(): Promise<PublicContentResponse> {
  await initRuntimeSupabaseConfig();
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client
        .from('public_wedding_site')
        .select('content, version_number, last_published_at')
        .maybeSingle();
      if (!error && data?.content && Number(data.version_number ?? 0) > 0) {
        const hydrated = hydrateWeddingContent(data.content as WeddingContent);
        if (hasWeddingContent(hydrated)) {
          return {
            content: hydrated,
            versionNumber: Number(data.version_number ?? 1),
            lastPublishedAt: String(data.last_published_at ?? ''),
            isPublished: true,
          };
        }
      }
    } catch {
      // Supabase tables may not be populated yet — fall through cleanly without demo content
    }
  }

  try {
    const res = await fetch('/api/public/content', { cache: 'no-store' });
    const parsed = await safeReadJson<PublicContentResponse>(res);
    if (res.ok && parsed.isJson && parsed.data) {
      if (parsed.data.isPublished && parsed.data.content) {
        const hydrated = hydrateWeddingContent(parsed.data.content);
        if (hasWeddingContent(hydrated)) {
          return {
            content: hydrated,
            versionNumber: Number(parsed.data.versionNumber ?? 1),
            lastPublishedAt: String(parsed.data.lastPublishedAt ?? ''),
            isPublished: true,
          };
        }
      }
      return {
        content: null,
        versionNumber: 0,
        lastPublishedAt: '',
        isPublished: false,
      };
    }
  } catch {
    // Static deployment without Express API route — return clean unpublished state
  }

  return {
    content: null,
    versionNumber: 0,
    lastPublishedAt: '',
    isPublished: false,
  };
}

export interface AuthStatusResponse {
  needsSetup: boolean;
  configuredViaEnv: boolean;
  adminEmailHint: string | null;
  mode: 'supabase' | 'server' | 'static_unconfigured';
}

export async function fetchAdminAuthStatus(): Promise<AuthStatusResponse> {
  await initRuntimeSupabaseConfig();
  try {
    const res = await fetch('/api/admin/auth/status', { cache: 'no-store' });
    const parsed = await safeReadJson<Omit<AuthStatusResponse, 'mode'>>(res);
    if (res.ok && parsed.isJson && parsed.data) {
      return { ...parsed.data, mode: 'server' };
    }
  } catch {
    // Express server not available on static hosting
  }

  if (getSupabaseClient()) {
    return {
      needsSetup: false,
      configuredViaEnv: true,
      adminEmailHint: null,
      mode: 'supabase',
    };
  }

  return {
    needsSetup: false,
    configuredViaEnv: false,
    adminEmailHint: null,
    mode: 'static_unconfigured',
  };
}

export async function setupInitialAdmin(email: string, password: string): Promise<{ email: string }> {
  const res = await fetch('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  const parsed = await safeReadJson<{ token?: string; email?: string; error?: string }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error(
      'Backend API is unavailable on this static deployment. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel Environment Variables to use Supabase Auth.',
    );
  }
  if (!res.ok || !parsed.data.token || !parsed.data.email) {
    throw new Error(parsed.data.error || 'Could not create administrator account.');
  }
  adminToken = parsed.data.token;
  adminEmailCache = parsed.data.email;
  adminSessionProvider = 'server';
  return { email: parsed.data.email };
}

export async function loginAdmin(email: string, password: string): Promise<{ email: string }> {
  await initRuntimeSupabaseConfig();
  const normalizedEmail = email.trim().toLowerCase();

  // Try Express admin auth first when backend server is active
  let expressAvailable = false;
  try {
    const res = await fetch('/api/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: normalizedEmail, password }),
    });
    const parsed = await safeReadJson<{ token?: string; email?: string; error?: string }>(res);
    if (parsed.isJson && parsed.data) {
      expressAvailable = true;
      if (res.ok && parsed.data.token && parsed.data.email) {
        adminToken = parsed.data.token;
        adminEmailCache = parsed.data.email;
        adminSessionProvider = 'server';
        return { email: parsed.data.email };
      }
      if (!getSupabaseClient()) {
        throw new Error(parsed.data.error || 'Invalid email or password.');
      }
    }
  } catch (err) {
    if (expressAvailable && !getSupabaseClient()) {
      throw err instanceof Error ? err : new Error('Invalid email or password.');
    }
  }

  const client = getSupabaseClient();
  if (client) {
    const { data, error } = await client.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error || !data.session) {
      const rawMsg = error?.message || 'Invalid email or password.';
      if (/invalid login credentials/i.test(rawMsg)) {
        throw new Error(
          'Invalid login credentials in Supabase Auth. Ensure this email & password are created and confirmed under Supabase Dashboard → Authentication → Users (preview accounts are separate from Supabase).',
        );
      }
      if (/email not confirmed/i.test(rawMsg)) {
        throw new Error(
          'Your Supabase user email is not confirmed yet. Confirm it in Supabase Dashboard → Authentication → Users.',
        );
      }
      throw new Error(rawMsg);
    }

    // Verify the authenticated Supabase user is authorized in public.admin_users
    const userId = data.user?.id;
    if (userId) {
      const { data: adminRow, error: adminCheckErr } = await client
        .from('admin_users')
        .select('id, role')
        .eq('id', userId)
        .maybeSingle();

      if (adminCheckErr) {
        await client.auth.signOut();
        throw new Error(
          `Signed in, but could not verify public.admin_users (${adminCheckErr.message}). Make sure supabase/schema.sql has been executed in Supabase SQL Editor.`,
        );
      }
      if (!adminRow) {
        await client.auth.signOut();
        throw new Error(
          'Your Supabase account exists, but is not yet authorized in public.admin_users. Run the SQL snippet below in Supabase SQL Editor, then sign in again.',
        );
      }
    }

    adminToken = data.session.access_token;
    adminEmailCache = data.user?.email || normalizedEmail;
    adminSessionProvider = 'supabase';
    return { email: adminEmailCache };
  }

  throw new Error(
    'No authentication backend is reachable on this deployment. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Vercel Settings -> Environment Variables and redeploy.',
  );
}

export async function requestAdminPasswordReset(email: string): Promise<void> {
  await initRuntimeSupabaseConfig();
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Password reset emails are only available when connected to Supabase Auth.');
  }
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Enter your administrator email address first.');
  }
  const { error } = await client.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: `${window.location.origin}/admin`,
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function changeAdminCredentials(payload: {
  currentPassword: string;
  newEmail: string;
  newPassword?: string;
}): Promise<{ email: string; message?: string }> {
  const normalizedEmail = payload.newEmail.trim().toLowerCase();
  const client = getSupabaseClient();

  if (adminSessionProvider === 'supabase' && client) {
    const updatePayload: { email?: string; password?: string } = {};
    if (normalizedEmail && normalizedEmail !== (adminEmailCache || '').toLowerCase()) {
      updatePayload.email = normalizedEmail;
    }
    if (payload.newPassword) {
      updatePayload.password = payload.newPassword;
    }
    const { data, error } = await client.auth.updateUser(updatePayload);
    if (error) {
      throw new Error(error.message);
    }
    const updatedEmail = data.user?.email || normalizedEmail;
    if (data.user?.id && updatePayload.email) {
      await client
        .from('admin_users')
        .update({ email: normalizedEmail })
        .eq('id', data.user.id);
    }
    adminEmailCache = updatedEmail;
    return {
      email: updatedEmail,
      message: updatePayload.email
        ? 'Credentials updated in Supabase Auth. Confirm your new email if confirmation is enabled.'
        : 'Password updated in Supabase Auth.',
    };
  }

  const res = await fetch('/api/admin/auth/change-credentials', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({
      currentPassword: payload.currentPassword,
      newEmail: normalizedEmail,
      newPassword: payload.newPassword || '',
    }),
  });
  const parsed = await safeReadJson<{ token?: string; email?: string; error?: string }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error('Credential update API is unavailable on this deployment.');
  }
  if (!res.ok || !parsed.data.token || !parsed.data.email) {
    throw new Error(parsed.data.error || 'Failed to update administrator credentials.');
  }
  adminToken = parsed.data.token;
  adminEmailCache = parsed.data.email;
  return { email: parsed.data.email, message: 'Administrator email and password updated.' };
}

function hydrateCmsState(cms: CmsState): CmsState {
  return {
    ...cms,
    draft: hydrateWeddingContent(cms.draft),
    published: hydrateWeddingContent(cms.published),
    versions: (cms.versions || []).map((v) => ({
      ...v,
      content: hydrateWeddingContent(v.content),
    })),
  };
}

function buildDefaultCmsState(): CmsState {
  return {
    draft: createEmptyWeddingContent(),
    published: createEmptyWeddingContent(),
    hasUnpublishedChanges: false,
    lastDraftSavedAt: '',
    lastPublishedAt: '',
    publishedVersionNumber: 0,
    versions: [],
  };
}

export async function fetchAdminCmsState(): Promise<{
  cms: CmsState;
  media: MediaAsset[];
  adminEmail: string;
}> {
  const client = getSupabaseClient();
  if (adminSessionProvider === 'supabase' && client) {
    const { data, error } = await client
      .from('wedding_settings')
      .select('*')
      .eq('id', 'primary')
      .maybeSingle();
    if (error) {
      throw new Error(
        `Supabase database error: ${error.message}. Ensure supabase/schema.sql has been executed and your user exists in public.admin_users.`,
      );
    }
    const { data: versionsData } = await client
      .from('published_versions')
      .select('*')
      .order('version_number', { ascending: false })
      .limit(20);

    if (!data) {
      return {
        cms: buildDefaultCmsState(),
        media: [],
        adminEmail: adminEmailCache || 'Admin',
      };
    }

    const pubVersion = Number(data.published_version_number ?? 0);
    const cms: CmsState = hydrateCmsState({
      draft: data.draft_payload as WeddingContent,
      published: data.published_payload as WeddingContent,
      hasUnpublishedChanges: Boolean(data.has_unpublished_changes),
      lastDraftSavedAt: data.last_draft_saved_at ? String(data.last_draft_saved_at) : '',
      lastPublishedAt: pubVersion > 0 && data.last_published_at ? String(data.last_published_at) : '',
      publishedVersionNumber: pubVersion,
      versions: (versionsData || []).map((v) => ({
        id: String(v.id),
        versionNumber: Number(v.version_number),
        publishedAt: String(v.published_at),
        publishedBy: String(v.published_by),
        note: String(v.note ?? ''),
        content: v.content as WeddingContent,
      })),
    });
    return { cms, media: [], adminEmail: adminEmailCache || 'Admin' };
  }

  const res = await fetch('/api/admin/state', {
    headers: authHeaders(),
    cache: 'no-store',
  });
  const parsed = await safeReadJson<{
    cms?: CmsState;
    media?: MediaAsset[];
    adminEmail?: string;
    error?: string;
  }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error('Admin API endpoint is unavailable on this deployment.');
  }
  if (!res.ok || !parsed.data.cms) {
    throw new Error(parsed.data.error || 'Failed to load CMS state.');
  }
  return {
    cms: hydrateCmsState(parsed.data.cms),
    media: parsed.data.media || [],
    adminEmail: parsed.data.adminEmail || adminEmailCache || 'Admin',
  };
}

export async function saveDraftContent(draft: WeddingContent): Promise<CmsState> {
  const hydratedDraft = hydrateWeddingContent(draft);
  const client = getSupabaseClient();
  if (adminSessionProvider === 'supabase' && client) {
    const now = new Date().toISOString();
    const { data: existing } = await client
      .from('wedding_settings')
      .select('published_payload, published_translations_ta, published_version_number, last_published_at')
      .eq('id', 'primary')
      .maybeSingle();

    const { error } = await client.from('wedding_settings').upsert({
      id: 'primary',
      draft_payload: hydratedDraft,
      published_payload: existing?.published_payload ?? createEmptyWeddingContent(),
      draft_translations_ta: hydratedDraft.translations?.ta ?? {},
      published_translations_ta: existing?.published_translations_ta ?? {},
      section_visibility: hydratedDraft.sectionVisibility ?? [],
      has_unpublished_changes: true,
      published_version_number: existing?.published_version_number ?? 0,
      last_draft_saved_at: now,
      last_published_at: existing?.last_published_at ?? now,
    });
    if (error) {
      throw new Error(`Failed to save draft to Supabase: ${error.message}`);
    }
    const state = await fetchAdminCmsState();
    return state.cms;
  }

  const res = await fetch('/api/admin/draft', {
    method: 'PUT',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ draft: hydratedDraft }),
  });
  const parsed = await safeReadJson<{ cms?: CmsState; error?: string }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error('Save Draft API is unavailable on this deployment.');
  }
  if (!res.ok || !parsed.data.cms) {
    throw new Error(parsed.data.error || 'Failed to save draft.');
  }
  return hydrateCmsState(parsed.data.cms);
}

export async function publishWeddingContent(
  draft: WeddingContent,
  note: string,
): Promise<{ cms: CmsState; version: PublishedVersion }> {
  const hydratedDraft = hydrateWeddingContent(draft);
  const client = getSupabaseClient();
  if (adminSessionProvider === 'supabase' && client) {
    const current = await fetchAdminCmsState();
    const nextVersion = current.cms.publishedVersionNumber + 1;
    const now = new Date().toISOString();
    const { error: upsertErr } = await client.from('wedding_settings').upsert({
      id: 'primary',
      draft_payload: hydratedDraft,
      published_payload: hydratedDraft,
      draft_translations_ta: hydratedDraft.translations?.ta ?? {},
      published_translations_ta: hydratedDraft.translations?.ta ?? {},
      section_visibility: hydratedDraft.sectionVisibility ?? [],
      has_unpublished_changes: false,
      published_version_number: nextVersion,
      last_draft_saved_at: now,
      last_published_at: now,
    });
    if (upsertErr) {
      throw new Error(`Failed to publish to Supabase: ${upsertErr.message}`);
    }
    const { data: vRow } = await client
      .from('published_versions')
      .insert({
        version_number: nextVersion,
        published_at: now,
        published_by: adminEmailCache || 'Admin',
        note,
        content: hydratedDraft,
      })
      .select('*')
      .single();
    const refreshed = await fetchAdminCmsState();
    broadcastPublishEvent(nextVersion);
    return {
      cms: refreshed.cms,
      version: {
        id: String(vRow?.id ?? `v${nextVersion}`),
        versionNumber: nextVersion,
        publishedAt: now,
        publishedBy: adminEmailCache || 'Admin',
        note,
        content: hydratedDraft,
      },
    };
  }

  const res = await fetch('/api/admin/publish', {
    method: 'POST',
    headers: authHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify({ draft: hydratedDraft, note }),
  });
  const parsed = await safeReadJson<{
    cms?: CmsState;
    version?: PublishedVersion;
    error?: string;
  }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error('Publish API is unavailable on this deployment.');
  }
  if (!res.ok || !parsed.data.cms || !parsed.data.version) {
    throw new Error(parsed.data.error || 'Failed to publish changes.');
  }
  broadcastPublishEvent(parsed.data.cms.publishedVersionNumber);
  return {
    cms: hydrateCmsState(parsed.data.cms),
    version: {
      ...parsed.data.version,
      content: hydrateWeddingContent(parsed.data.version.content),
    },
  };
}

export async function restorePublishedVersion(versionId: string): Promise<CmsState> {
  const client = getSupabaseClient();
  if (adminSessionProvider === 'supabase' && client) {
    const { data: versionRow, error } = await client
      .from('published_versions')
      .select('*')
      .eq('id', versionId)
      .maybeSingle();
    if (error || !versionRow?.content) {
      throw new Error(error?.message || 'Version not found.');
    }
    return saveDraftContent(versionRow.content as WeddingContent);
  }

  const res = await fetch(`/api/admin/restore/${encodeURIComponent(versionId)}`, {
    method: 'POST',
    headers: authHeaders(),
  });
  const parsed = await safeReadJson<{ cms?: CmsState; error?: string }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error('Restore API is unavailable on this deployment.');
  }
  if (!res.ok || !parsed.data.cms) {
    throw new Error(parsed.data.error || 'Failed to restore version.');
  }
  return hydrateCmsState(parsed.data.cms);
}

export async function discardDraftChanges(): Promise<CmsState> {
  const client = getSupabaseClient();
  if (adminSessionProvider === 'supabase' && client) {
    const current = await fetchAdminCmsState();
    const now = new Date().toISOString();
    const { error } = await client
      .from('wedding_settings')
      .update({
        draft_payload: current.cms.published,
        draft_translations_ta: current.cms.published.translations?.ta ?? {},
        has_unpublished_changes: false,
        last_draft_saved_at: now,
      })
      .eq('id', 'primary');
    if (error) {
      throw new Error(`Failed to discard draft: ${error.message}`);
    }
    const refreshed = await fetchAdminCmsState();
    return refreshed.cms;
  }

  const res = await fetch('/api/admin/reset-draft', {
    method: 'POST',
    headers: authHeaders(),
  });
  const parsed = await safeReadJson<{ cms?: CmsState; error?: string }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error('Reset Draft API is unavailable on this deployment.');
  }
  if (!res.ok || !parsed.data.cms) {
    throw new Error(parsed.data.error || 'Failed to discard draft changes.');
  }
  return hydrateCmsState(parsed.data.cms);
}

export async function uploadMediaAsset(file: File): Promise<{ asset: MediaAsset; media: MediaAsset[] }> {
  const client = getSupabaseClient();
  if (adminSessionProvider === 'supabase' && client) {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
    const pathName = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await client.storage.from('wedding-media').upload(pathName, file);
    if (error) {
      throw new Error(`Supabase Storage upload failed: ${error.message}`);
    }
    const { data: pub } = client.storage.from('wedding-media').getPublicUrl(pathName);
    const asset: MediaAsset = {
      id: pathName,
      name: file.name,
      url: pub.publicUrl,
      mimeType: file.type,
      size: file.size,
      uploadedAt: new Date().toISOString(),
    };
    return { asset, media: [asset] };
  }

  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: authHeaders(),
    body: formData,
  });
  const parsed = await safeReadJson<{
    asset?: MediaAsset;
    media?: MediaAsset[];
    error?: string;
  }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error('Upload API is unavailable on this deployment.');
  }
  if (!res.ok || !parsed.data.asset) {
    throw new Error(parsed.data.error || 'Failed to upload media file.');
  }
  return { asset: parsed.data.asset, media: parsed.data.media || [] };
}

export async function deleteMediaAsset(id: string): Promise<MediaAsset[]> {
  const client = getSupabaseClient();
  if (adminSessionProvider === 'supabase' && client) {
    const { error } = await client.storage.from('wedding-media').remove([id]);
    if (error) {
      throw new Error(`Failed to remove media from Supabase Storage: ${error.message}`);
    }
    return [];
  }

  const res = await fetch(`/api/admin/media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: authHeaders(),
  });
  const parsed = await safeReadJson<{ media?: MediaAsset[]; error?: string }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error('Delete Media API is unavailable on this deployment.');
  }
  if (!res.ok) {
    throw new Error(parsed.data.error || 'Failed to delete media asset.');
  }
  return parsed.data.media || [];
}

// =========================================================================
// SUPABASE RUNTIME CONFIGURATION API (ADMIN ONLY)
// Works with server-side encrypted Express routes AND gracefully on Vercel static builds
// =========================================================================

function buildStaticSupabaseSummary(): SupabaseConfigSummary {
  const active = getActiveSupabaseRuntimeConfig();
  return {
    configured: active.configured,
    source: active.source,
    projectName: active.projectName,
    projectUrl: active.projectUrl,
    maskedKey: maskPublishableKey(active.publishableKey),
    publishableKey: active.publishableKey,
    description:
      staticDescription ||
      (active.source === 'env'
        ? 'Loaded from Vercel / Vite environment variables (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY).'
        : ''),
    connectionStatus: staticLastStatus ?? active.connectionStatus,
    databaseStatus: staticDatabaseStatus,
    storageStatus: staticStorageStatus,
    lastTestedAt: staticLastTestedAt ?? active.lastTestedAt,
    lastUpdatedAt: active.lastUpdatedAt,
    updatedBy: active.source === 'env' ? 'Environment Variable' : adminEmailCache,
    hasPreviousConfig: Boolean(staticPreviousRuntimeConfig),
    previousConfigPreview: staticPreviousRuntimeConfig
      ? {
          projectName: staticPreviousRuntimeConfig.projectName || 'Previous Project',
          projectUrl: staticPreviousRuntimeConfig.projectUrl,
          updatedAt:
            staticPreviousRuntimeConfig.lastUpdatedAt || new Date().toISOString(),
        }
      : null,
    encryptionPersistedViaEnv: active.source === 'env',
  };
}

async function runBrowserSupabaseConnectionTest(
  rawUrl: string,
  rawKey: string,
): Promise<SupabaseTestResult> {
  const started = Date.now();
  const testedAt = new Date().toISOString();

  const urlCheck = validateSupabaseUrl(rawUrl);
  if (!urlCheck.valid || !urlCheck.normalizedUrl) {
    return {
      ok: false,
      status: rawUrl.trim() ? 'Connection Failed' : 'Configuration Missing',
      databaseStatus: 'Not Configured',
      storageStatus: 'Not Configured',
      message: urlCheck.error || 'Invalid Supabase Project URL.',
      testedAt,
      latencyMs: Date.now() - started,
      tables: [],
    };
  }

  const keyCheck = validateSupabasePublishableKey(rawKey);
  if (!keyCheck.valid) {
    return {
      ok: false,
      status: rawKey.trim() ? 'Authentication Error' : 'Configuration Missing',
      databaseStatus: 'Not Configured',
      storageStatus: 'Not Configured',
      message: keyCheck.error || 'Invalid Supabase Publishable Key.',
      testedAt,
      latencyMs: Date.now() - started,
      tables: [],
    };
  }

  const normalizedUrl = urlCheck.normalizedUrl;
  const cleanKey = rawKey.trim();
  const headers: Record<string, string> = {
    apikey: cleanKey,
    Accept: 'application/json',
  };
  if (keyCheck.keyKind === 'anon_jwt') {
    headers.Authorization = `Bearer ${cleanKey}`;
  }

  let authStatus = 0;
  try {
    const authRes = await fetch(`${normalizedUrl}/auth/v1/settings`, {
      method: 'GET',
      headers,
    });
    authStatus = authRes.status;
  } catch {
    return {
      ok: false,
      status: 'Connection Failed',
      databaseStatus: 'Unreachable',
      storageStatus: 'Unreachable',
      message: 'Could not reach the Supabase project URL. Verify the URL is active and valid.',
      testedAt,
      latencyMs: Date.now() - started,
      tables: [],
    };
  }

  if (authStatus === 401 || authStatus === 403) {
    return {
      ok: false,
      status: 'Authentication Error',
      databaseStatus: 'Access Restricted',
      storageStatus: 'Access Restricted',
      message: 'Supabase rejected the Publishable / Anon Key (401/403). Verify the key matches this project.',
      testedAt,
      latencyMs: Date.now() - started,
      tables: [],
    };
  }
  if (authStatus < 200 || authStatus >= 300) {
    return {
      ok: false,
      status: 'Connection Failed',
      databaseStatus: 'Unreachable',
      storageStatus: 'Unreachable',
      message: `Supabase gateway returned unexpected HTTP ${authStatus}.`,
      testedAt,
      latencyMs: Date.now() - started,
      tables: [],
    };
  }

  const tables: TableCheckResult[] = [];
  let missingCount = 0;
  let reachableCount = 0;
  let anyAuthBlocked = false;

  for (const table of REQUIRED_PUBLIC_TABLES) {
    try {
      const res = await fetch(`${normalizedUrl}/rest/v1/${table}?select=*&limit=1`, {
        method: 'GET',
        headers,
      });
      if (res.status >= 200 && res.status < 300) {
        reachableCount += 1;
        tables.push({ table, accessible: true, detail: 'Reachable under RLS' });
      } else if (res.status === 404) {
        missingCount += 1;
        tables.push({ table, accessible: false, detail: 'Table/view missing — run supabase/schema.sql' });
      } else if (res.status === 401 || res.status === 403) {
        anyAuthBlocked = true;
        tables.push({ table, accessible: false, detail: 'Blocked by API key or RLS policy' });
      } else {
        tables.push({ table, accessible: false, detail: `HTTP ${res.status}` });
      }
    } catch {
      tables.push({ table, accessible: false, detail: 'Request failed' });
    }
  }

  let storageStatus: SupabaseSubStatus = 'Unreachable';
  try {
    const sRes = await fetch(`${normalizedUrl}/storage/v1/object/list/wedding-media`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ prefix: '', limit: 1 }),
    });
    if (sRes.status >= 200 && sRes.status < 300) {
      storageStatus = 'Healthy';
    } else if (sRes.status === 400 || sRes.status === 401 || sRes.status === 403 || sRes.status === 404) {
      storageStatus = 'Access Restricted';
    }
  } catch {
    storageStatus = 'Unreachable';
  }

  let finalStatus: SupabaseConnectionStatus = 'Connected';
  let databaseStatus: SupabaseSubStatus = 'Healthy';
  let message = 'Connected to Supabase. Database tables and RLS policies are reachable.';

  if (anyAuthBlocked && reachableCount === 0) {
    finalStatus = 'Database Access Error';
    databaseStatus = 'Access Restricted';
    message = 'Connected to Supabase Auth, but database access was blocked by RLS/permissions.';
  } else if (missingCount > 0) {
    finalStatus = 'Database Access Error';
    databaseStatus = 'Missing Tables';
    message = 'Supabase project is reachable, but required wedding tables are missing. Run supabase/schema.sql first.';
  } else if (reachableCount === 0) {
    finalStatus = 'Database Access Error';
    databaseStatus = 'Unreachable';
    message = 'PostgREST endpoint did not return accessible wedding tables.';
  }

  const ok = finalStatus === 'Connected';
  return {
    ok,
    status: finalStatus,
    databaseStatus,
    storageStatus,
    message,
    testedAt,
    latencyMs: Date.now() - started,
    tables,
    verificationToken: ok ? `client-verified:${testedAt}` : undefined,
  };
}

export async function fetchSupabaseConfig(): Promise<SupabaseConfigSummary> {
  try {
    const res = await fetch('/api/admin/supabase/config', {
      headers: authHeaders(),
      cache: 'no-store',
    });
    const parsed = await safeReadJson<{ config?: SupabaseConfigSummary; error?: string }>(res);
    if (parsed.isJson && parsed.data) {
      if (!res.ok || !parsed.data.config) {
        throw new Error(parsed.data.error || 'Failed to load Supabase configuration.');
      }
      return parsed.data.config;
    }
  } catch (err) {
    if (adminSessionProvider === 'server') {
      throw err instanceof Error ? err : new Error('Failed to load Supabase configuration.');
    }
  }

  return buildStaticSupabaseSummary();
}

export async function testSupabaseConnection(payload: {
  useExisting?: boolean;
  projectUrl?: string;
  publishableKey?: string;
}): Promise<{ result: SupabaseTestResult; config: SupabaseConfigSummary }> {
  try {
    const res = await fetch('/api/admin/supabase/test', {
      method: 'POST',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const parsed = await safeReadJson<{
      result?: SupabaseTestResult;
      config?: SupabaseConfigSummary;
      error?: string;
    }>(res);
    if (parsed.isJson && parsed.data) {
      if (!res.ok || !parsed.data.result || !parsed.data.config) {
        throw new Error(parsed.data.error || 'Failed to execute Supabase connection test.');
      }
      return { result: parsed.data.result, config: parsed.data.config };
    }
  } catch (err) {
    if (adminSessionProvider === 'server') {
      throw err instanceof Error ? err : new Error('Failed to execute Supabase connection test.');
    }
  }

  // Static deployment fallback: execute live browser connection test directly against Supabase
  const active = getActiveSupabaseRuntimeConfig();
  const targetUrl = payload.useExisting ? active.projectUrl : payload.projectUrl || '';
  const targetKey = payload.useExisting ? active.publishableKey : payload.publishableKey || '';
  const result = await runBrowserSupabaseConnectionTest(targetUrl, targetKey);
  if (payload.useExisting) {
    staticLastStatus = result.status;
    staticDatabaseStatus = result.databaseStatus;
    staticStorageStatus = result.storageStatus;
    if (result.ok) {
      staticLastTestedAt = result.testedAt;
    }
  }
  return { result, config: buildStaticSupabaseSummary() };
}

export async function saveSupabaseConfig(payload: {
  projectName: string;
  projectUrl: string;
  publishableKey: string;
  description: string;
  verificationToken: string;
}): Promise<SupabaseConfigSummary> {
  try {
    const res = await fetch('/api/admin/supabase/config', {
      method: 'PUT',
      headers: authHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    const parsed = await safeReadJson<{
      config?: SupabaseConfigSummary;
      publicRuntimeConfig?: PublicSupabaseRuntimeConfig;
      error?: string;
    }>(res);
    if (parsed.isJson && parsed.data) {
      if (!res.ok || !parsed.data.config) {
        throw new Error(parsed.data.error || 'Failed to save Supabase configuration.');
      }
      if (parsed.data.publicRuntimeConfig) {
        applyRuntimeSupabaseConfig(parsed.data.publicRuntimeConfig);
        broadcastSupabaseConfigChanged();
      }
      return parsed.data.config;
    }
  } catch (err) {
    if (adminSessionProvider === 'server') {
      throw err instanceof Error ? err : new Error('Failed to save Supabase configuration.');
    }
  }

  // Static deployment fallback: re-verify live, apply in-memory runtime client safely
  const verify = await runBrowserSupabaseConnectionTest(payload.projectUrl, payload.publishableKey);
  if (!verify.ok) {
    throw new Error(verify.message || 'Connection test must pass before activating configuration.');
  }

  const current = getActiveSupabaseRuntimeConfig();
  if (current.configured) {
    staticPreviousRuntimeConfig = { ...current };
  }
  const normalizedUrl = validateSupabaseUrl(payload.projectUrl).normalizedUrl || payload.projectUrl.trim();
  const now = new Date().toISOString();
  const nextRuntime: PublicSupabaseRuntimeConfig = {
    configured: true,
    source: 'runtime',
    projectName: payload.projectName.trim() || new URL(normalizedUrl).hostname,
    projectUrl: normalizedUrl,
    publishableKey: payload.publishableKey.trim(),
    connectionStatus: 'Connected',
    lastTestedAt: verify.testedAt,
    lastUpdatedAt: now,
  };
  staticLastStatus = 'Connected';
  staticDatabaseStatus = verify.databaseStatus;
  staticStorageStatus = verify.storageStatus;
  staticLastTestedAt = verify.testedAt;
  staticDescription = payload.description.trim();

  applyRuntimeSupabaseConfig(nextRuntime);
  broadcastSupabaseConfigChanged();
  return buildStaticSupabaseSummary();
}

export async function restorePreviousSupabaseConfig(): Promise<SupabaseConfigSummary> {
  try {
    const res = await fetch('/api/admin/supabase/restore', {
      method: 'POST',
      headers: authHeaders(),
    });
    const parsed = await safeReadJson<{
      config?: SupabaseConfigSummary;
      publicRuntimeConfig?: PublicSupabaseRuntimeConfig;
      error?: string;
    }>(res);
    if (parsed.isJson && parsed.data) {
      if (!res.ok || !parsed.data.config) {
        throw new Error(parsed.data.error || 'Failed to restore previous Supabase configuration.');
      }
      if (parsed.data.publicRuntimeConfig) {
        applyRuntimeSupabaseConfig(parsed.data.publicRuntimeConfig);
        broadcastSupabaseConfigChanged();
      }
      return parsed.data.config;
    }
  } catch (err) {
    if (adminSessionProvider === 'server') {
      throw err instanceof Error
        ? err
        : new Error('Failed to restore previous Supabase configuration.');
    }
  }

  if (!staticPreviousRuntimeConfig) {
    throw new Error('No previous working configuration is available to restore.');
  }
  const current = getActiveSupabaseRuntimeConfig();
  const toRestore = staticPreviousRuntimeConfig;
  staticPreviousRuntimeConfig = current.configured ? { ...current } : null;
  applyRuntimeSupabaseConfig(toRestore);
  broadcastSupabaseConfigChanged();
  return buildStaticSupabaseSummary();
}

export async function clearSupabaseConfig(): Promise<SupabaseConfigSummary> {
  try {
    const res = await fetch('/api/admin/supabase/config', {
      method: 'DELETE',
      headers: authHeaders(),
    });
    const parsed = await safeReadJson<{
      config?: SupabaseConfigSummary;
      publicRuntimeConfig?: PublicSupabaseRuntimeConfig;
      error?: string;
    }>(res);
    if (parsed.isJson && parsed.data) {
      if (!res.ok || !parsed.data.config) {
        throw new Error(parsed.data.error || 'Failed to clear Supabase configuration.');
      }
      if (parsed.data.publicRuntimeConfig) {
        applyRuntimeSupabaseConfig(parsed.data.publicRuntimeConfig);
        broadcastSupabaseConfigChanged();
      }
      return parsed.data.config;
    }
  } catch (err) {
    if (adminSessionProvider === 'server') {
      throw err instanceof Error ? err : new Error('Failed to clear Supabase configuration.');
    }
  }

  const current = getActiveSupabaseRuntimeConfig();
  if (current.configured) {
    staticPreviousRuntimeConfig = { ...current };
  }
  staticLastStatus = null;
  staticDatabaseStatus = 'Not Configured';
  staticStorageStatus = 'Not Configured';
  staticDescription = '';
  applyRuntimeSupabaseConfig({
    configured: false,
    source: 'none',
    projectName: '',
    projectUrl: '',
    publishableKey: '',
    connectionStatus: 'Configuration Missing',
    lastTestedAt: null,
    lastUpdatedAt: null,
  });
  broadcastSupabaseConfigChanged();
  return buildStaticSupabaseSummary();
}
