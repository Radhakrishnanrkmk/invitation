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

export async function clearAdminSession(): Promise<void> {
  const client = getSupabaseClient();
  adminToken = null;
  adminEmailCache = null;
  adminSessionProvider = null;
  if (client) {
    try {
      await client.auth.signOut();
    } catch {
      // Ignore signOut network errors while clearing local session
    }
  }
}

export interface RestoreSessionResult {
  authenticated: boolean;
  email: string | null;
  error?: string;
}

export async function restoreAdminSession(): Promise<RestoreSessionResult> {
  await initRuntimeSupabaseConfig();
  const client = getSupabaseClient();

  if (client) {
    try {
      const { data: sessionData, error: sessionErr } = await client.auth.getSession();
      if (sessionErr) {
        return {
          authenticated: false,
          email: null,
          error: `Could not restore Supabase session: ${sessionErr.message}`,
        };
      }

      const session = sessionData.session;
      if (!session?.user) {
        adminToken = null;
        adminEmailCache = null;
        adminSessionProvider = null;
        return { authenticated: false, email: null };
      }

      const { data: adminRow, error: adminCheckErr } = await client
        .from('admin_users')
        .select('id, email, role')
        .eq('id', session.user.id)
        .maybeSingle();

      if (adminCheckErr) {
        // Transient DB error or missing schema — do NOT delete/sign out the session
        return {
          authenticated: false,
          email: null,
          error: `Session found, but failed to verify admin authorization: ${adminCheckErr.message}`,
        };
      }

      if (!adminRow) {
        await client.auth.signOut();
        adminToken = null;
        adminEmailCache = null;
        adminSessionProvider = null;
        return {
          authenticated: false,
          email: null,
          error: 'This account is not authorized in public.admin_users.',
        };
      }

      adminToken = session.access_token;
      adminEmailCache = session.user.email || adminRow.email || null;
      adminSessionProvider = 'supabase';
      return { authenticated: true, email: adminEmailCache };
    } catch (err: unknown) {
      return {
        authenticated: false,
        email: null,
        error: err instanceof Error ? err.message : 'Unable to restore session.',
      };
    }
  }

  return {
    authenticated: Boolean(adminToken && adminEmailCache),
    email: adminEmailCache,
  };
}

export function subscribeAdminAuthChanges(onAuthChange: (email: string | null) => void): () => void {
  const client = getSupabaseClient();
  if (!client) return () => {};
  const { data } = client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT' || !session?.user) {
      if (adminSessionProvider === 'supabase') {
        adminToken = null;
        adminEmailCache = null;
        adminSessionProvider = null;
        onAuthChange(null);
      }
      return;
    }

    if (event === 'TOKEN_REFRESHED' || event === 'SIGNED_IN' || event === 'USER_UPDATED') {
      adminToken = session.access_token;
      adminEmailCache = session.user.email || adminEmailCache;
      adminSessionProvider = 'supabase';
      onAuthChange(adminEmailCache);
    }
  });
  return () => data.subscription.unsubscribe();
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
  schemaMigrationNeeded?: boolean;
  statusError?: string;
}

export async function fetchAdminAuthStatus(): Promise<AuthStatusResponse> {
  await initRuntimeSupabaseConfig();
  const client = getSupabaseClient();

  // Whenever Supabase is configured, check Supabase Auth first
  if (client) {
    try {
      const { data: hasAdmin, error: rpcErr } = await client.rpc('has_admin_account');
      if (!rpcErr && typeof hasAdmin === 'boolean') {
        return {
          needsSetup: !hasAdmin,
          configuredViaEnv: true,
          adminEmailHint: null,
          mode: 'supabase',
          schemaMigrationNeeded: false,
        };
      }

      const rpcMsg = rpcErr?.message || '';
      const missingRpc =
        rpcErr?.code === 'PGRST202' ||
        rpcErr?.code === '42883' ||
        /has_admin_account|could not find the function/i.test(rpcMsg);

      if (missingRpc) {
        return {
          needsSetup: false,
          configuredViaEnv: true,
          adminEmailHint: null,
          mode: 'supabase',
          schemaMigrationNeeded: true,
        };
      }

      const isNetworkFail = /failed to fetch|network|load failed|aborted/i.test(rpcMsg);
      if (isNetworkFail) {
        // Supabase network unreachable — check if server fallback is available
        try {
          const sRes = await fetch('/api/admin/auth/status', { cache: 'no-store' });
          const parsed = await safeReadJson<Omit<AuthStatusResponse, 'mode'>>(sRes);
          if (sRes.ok && parsed.isJson && parsed.data) {
            return {
              ...parsed.data,
              mode: 'server',
              statusError:
                'Supabase is temporarily unreachable (Failed to fetch). You can sign in using your server administrator password.',
            };
          }
        } catch {
          // Server also unreachable
        }
      }

      return {
        needsSetup: false,
        configuredViaEnv: true,
        adminEmailHint: null,
        mode: 'supabase',
        statusError: isNetworkFail
          ? 'Unable to connect to Supabase (Failed to fetch). Verify your internet connection or check if your Supabase project is active.'
          : rpcMsg || 'Could not verify Supabase administrator status.',
      };
    } catch (err: unknown) {
      const isNetworkFail =
        err instanceof Error && /failed to fetch|network|load failed|aborted/i.test(err.message);
      if (isNetworkFail) {
        try {
          const sRes = await fetch('/api/admin/auth/status', { cache: 'no-store' });
          const parsed = await safeReadJson<Omit<AuthStatusResponse, 'mode'>>(sRes);
          if (sRes.ok && parsed.isJson && parsed.data) {
            return {
              ...parsed.data,
              mode: 'server',
              statusError:
                'Supabase is temporarily unreachable (Failed to fetch). You can sign in using your server administrator password.',
            };
          }
        } catch {
          // Server also unreachable
        }
      }
      return {
        needsSetup: false,
        configuredViaEnv: true,
        adminEmailHint: null,
        mode: 'supabase',
        statusError: isNetworkFail
          ? 'Unable to connect to Supabase (Failed to fetch). Verify your internet connection or check if your Supabase project is active.'
          : err instanceof Error
            ? err.message
            : 'Unable to reach Supabase authentication service.',
      };
    }
  }

  try {
    const res = await fetch('/api/admin/auth/status', { cache: 'no-store' });
    const parsed = await safeReadJson<Omit<AuthStatusResponse, 'mode'>>(res);
    if (res.ok && parsed.isJson && parsed.data) {
      return { ...parsed.data, mode: 'server' };
    }
  } catch {
    // Express server not available on static hosting
  }

  return {
    needsSetup: false,
    configuredViaEnv: false,
    adminEmailHint: null,
    mode: 'static_unconfigured',
  };
}

export async function setupInitialAdmin(
  email: string,
  password: string,
): Promise<{ email: string; requiresLogin: boolean; message: string }> {
  await initRuntimeSupabaseConfig();
  const normalizedEmail = email.trim().toLowerCase();
  if (!normalizedEmail || !normalizedEmail.includes('@')) {
    throw new Error('Please enter a valid administrator email address.');
  }
  if (password.length < 6) {
    throw new Error('Password must be at least 6 characters.');
  }

  const client = getSupabaseClient();
  if (client) {
    const { data: hasAdmin, error: checkErr } = await client.rpc('has_admin_account');
    if (checkErr) {
      throw new Error(
        `Database setup function missing or unreachable (${checkErr.message}). Run supabase/migration_permanent_auth.sql in Supabase SQL Editor first.`,
      );
    }
    if (hasAdmin === true) {
      throw new Error(
        'An administrator account already exists. Public registration is permanently disabled — please sign in.',
      );
    }

    const { data, error: signUpErr } = await client.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo: `${window.location.origin}/admin`,
      },
    });
    if (signUpErr || !data.user) {
      throw new Error(signUpErr?.message || 'Could not create Supabase administrator account.');
    }

    // Supabase returns empty identities if the email already exists in auth.users
    if (Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      throw new Error(
        'An account with this email already exists in Supabase Auth. Please sign in with your password.',
      );
    }

    const { error: claimErr } = await client.rpc('claim_first_admin', {
      p_user_id: data.user.id,
      p_email: normalizedEmail,
    });
    if (claimErr) {
      throw new Error(claimErr.message || 'Could not authorize initial administrator.');
    }

    // Clear any temporary sign-up session and send the admin to the normal Login screen
    await client.auth.signOut();
    adminToken = null;
    adminEmailCache = null;
    adminSessionProvider = null;

    return {
      email: normalizedEmail,
      requiresLogin: true,
      message: data.session
        ? 'Permanent administrator account created. Please sign in with your email and password.'
        : 'Administrator account created. Confirm your email if required by Supabase Auth, then sign in.',
    };
  }

  const res = await fetch('/api/admin/auth/setup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: normalizedEmail, password }),
  });
  const parsed = await safeReadJson<{ token?: string; email?: string; error?: string }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error(
      'Backend API is unavailable on this static deployment. Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render / hosting Environment Variables to use Supabase Auth.',
    );
  }
  if (!res.ok || !parsed.data.token || !parsed.data.email) {
    throw new Error(parsed.data.error || 'Could not create administrator account.');
  }
  adminToken = null;
  adminEmailCache = null;
  adminSessionProvider = null;
  return {
    email: parsed.data.email,
    requiresLogin: true,
    message: 'Administrator account created. Please sign in with your email and password.',
  };
}

async function loginServerAdmin(
  email: string,
  password: string,
  previousError?: string,
): Promise<{ email: string }> {
  try {
    const res = await fetch('/api/admin/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const parsed = await safeReadJson<{ token?: string; email?: string; error?: string }>(res);
    if (parsed.isJson && parsed.data) {
      if (res.ok && parsed.data.token && parsed.data.email) {
        adminToken = parsed.data.token;
        adminEmailCache = parsed.data.email;
        adminSessionProvider = 'server';
        return { email: parsed.data.email };
      }
      throw new Error(parsed.data.error || 'Invalid email or password.');
    }
  } catch (err) {
    if (err instanceof Error && !/fetch|network/i.test(err.message)) {
      throw err;
    }
  }

  throw new Error(
    previousError && /failed to fetch|network/i.test(previousError)
      ? 'Unable to reach the Supabase authentication service (Failed to fetch). Verify your network connection and Supabase project status.'
      : 'Invalid email or password.',
  );
}

export async function loginAdmin(email: string, password: string): Promise<{ email: string }> {
  await initRuntimeSupabaseConfig();
  const normalizedEmail = email.trim().toLowerCase();

  // When Supabase is configured, check Supabase Auth first
  const client = getSupabaseClient();
  if (client) {
    try {
      const { data, error } = await client.auth.signInWithPassword({
        email: normalizedEmail,
        password,
      });
      if (error || !data.session) {
        const rawMsg = error?.message || 'Invalid email or password.';
        if (/failed to fetch|network/i.test(rawMsg)) {
          // If Supabase project is unreachable, fallback to server login if available
          return await loginServerAdmin(normalizedEmail, password, rawMsg);
        }
        if (/invalid login credentials/i.test(rawMsg)) {
          try {
            return await loginServerAdmin(normalizedEmail, password, rawMsg);
          } catch {
            throw new Error('Invalid email or password.');
          }
        }
        if (/email not confirmed/i.test(rawMsg)) {
          throw new Error(
            'Your Supabase user email is not confirmed yet. Confirm it in Supabase Dashboard → Authentication → Users.',
          );
        }
        throw new Error(rawMsg);
      }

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
            'Your Supabase account exists, but is not authorized in public.admin_users.',
          );
        }
      }

      adminToken = data.session.access_token;
      adminEmailCache = data.user?.email || normalizedEmail;
      adminSessionProvider = 'supabase';
      return { email: adminEmailCache };
    } catch (err: unknown) {
      if (err instanceof Error && /failed to fetch|network/i.test(err.message)) {
        return await loginServerAdmin(normalizedEmail, password, err.message);
      }
      throw err;
    }
  }

  return await loginServerAdmin(normalizedEmail, password);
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
    const currentEmail = (adminEmailCache || '').trim().toLowerCase();
    if (!currentEmail) {
      throw new Error('Active administrator session not found. Please sign in again.');
    }
    if (!payload.currentPassword) {
      throw new Error('Enter your current password to confirm credential changes.');
    }

    // Re-authenticate with current password against Supabase Auth before updating credentials
    const { error: verifyErr } = await client.auth.signInWithPassword({
      email: currentEmail,
      password: payload.currentPassword,
    });
    if (verifyErr) {
      throw new Error('Current password is incorrect.');
    }

    const updatePayload: { email?: string; password?: string } = {};
    if (normalizedEmail && normalizedEmail !== currentEmail) {
      updatePayload.email = normalizedEmail;
    }
    if (payload.newPassword) {
      updatePayload.password = payload.newPassword;
    }
    const { data, error } = await client.auth.updateUser(updatePayload);
    if (error) {
      throw new Error(error.message);
    }

    const updatedEmail = data.user?.email || currentEmail;
    if (data.user?.id && updatePayload.email) {
      await client
        .from('admin_users')
        .update({ email: normalizedEmail, updated_at: new Date().toISOString() })
        .eq('id', data.user.id);
    }
    const { data: latestSession } = await client.auth.getSession();
    if (latestSession.session?.access_token) {
      adminToken = latestSession.session.access_token;
    }
    adminEmailCache = updatedEmail;
    return {
      email: updatedEmail,
      message: updatePayload.email
        ? 'Credentials updated in Supabase Auth. Confirm your new email address if confirmation is enabled.'
        : 'Password updated permanently on your Supabase Auth account.',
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

async function listSupabaseMedia(client: NonNullable<ReturnType<typeof getSupabaseClient>>): Promise<MediaAsset[]> {
  try {
    const { data, error } = await client.storage.from('wedding-media').list('uploads', {
      limit: 200,
      sortBy: { column: 'created_at', order: 'desc' },
    });
    if (error || !data) return [];
    return data
      .filter((item) => item.name && item.name !== '.emptyFolderPlaceholder')
      .map((item) => {
        const objectPath = `uploads/${item.name}`;
        const { data: pub } = client.storage.from('wedding-media').getPublicUrl(objectPath);
        const meta = (item.metadata ?? {}) as { mimetype?: string; size?: number };
        const ext = item.name.split('.').pop()?.toLowerCase() || '';
        const fallbackMime =
          ext === 'mp3' || ext === 'wav' || ext === 'ogg' || ext === 'm4a'
            ? `audio/${ext}`
            : `image/${ext || 'jpeg'}`;
        return {
          id: objectPath,
          name: item.name,
          url: pub.publicUrl,
          mimeType: meta.mimetype || fallbackMime,
          size: Number(meta.size ?? 0),
          uploadedAt: item.created_at || new Date().toISOString(),
        };
      });
  } catch {
    return [];
  }
}

async function syncNormalizedSupabaseTables(
  client: NonNullable<ReturnType<typeof getSupabaseClient>>,
  status: 'draft' | 'published',
  payload: WeddingContent,
): Promise<void> {
  const now = new Date().toISOString();
  const ta = payload.translations?.ta;

  // 1. Couple details (EN & TA rows)
  const coupleRows = [
    {
      id: `${status}_en`,
      status,
      lang: 'en',
      bride_name: payload.couple.brideName ?? '',
      groom_name: payload.couple.groomName ?? '',
      bride_parents: payload.couple.brideParents ?? '',
      groom_parents: payload.couple.groomParents ?? '',
      couple_initials: payload.couple.coupleInitials ?? '',
      invitation_heading: payload.couple.welcomeHeading ?? '',
      couple_description: payload.couple.coupleDescription ?? '',
      closing_message: payload.couple.closingMessage ?? '',
      updated_at: now,
    },
    {
      id: `${status}_ta`,
      status,
      lang: 'ta',
      bride_name: ta?.couple.brideName ?? '',
      groom_name: ta?.couple.groomName ?? '',
      bride_parents: ta?.couple.brideParents ?? '',
      groom_parents: ta?.couple.groomParents ?? '',
      couple_initials: ta?.couple.coupleInitials ?? '',
      invitation_heading: ta?.couple.welcomeHeading ?? '',
      couple_description: ta?.couple.coupleDescription ?? '',
      closing_message: ta?.couple.closingMessage ?? '',
      updated_at: now,
    },
  ];
  const { error: coupleErr } = await client.from('couple_details').upsert(coupleRows);
  if (coupleErr) throw new Error(`Failed saving couple details: ${coupleErr.message}`);

  // 2. Website sections & ordering
  const visItems = payload.sectionVisibility ?? [];
  if (visItems.length > 0) {
    const sectionRows = visItems.map((item) => ({
      id: `${status}:${item.id}`,
      status,
      label: item.label,
      kind: item.kind,
      enabled: item.enabled,
      sort_order: item.sortOrder,
      updated_at: now,
    }));
    const { error: secErr } = await client.from('website_sections').upsert(sectionRows);
    if (secErr) throw new Error(`Failed saving section visibility: ${secErr.message}`);
  }

  // 3. Theme, typography, animation, and music settings
  const { error: themeErr } = await client.from('theme_settings').upsert({
    id: status,
    status,
    background_color: payload.theme.backgroundColor,
    primary_color: payload.theme.primaryColor,
    secondary_color: payload.theme.secondaryColor,
    accent_color: payload.theme.accentColor,
    typography: payload.typography,
    button_style: payload.theme.buttonStyle,
    updated_at: now,
  });
  if (themeErr) throw new Error(`Failed saving theme settings: ${themeErr.message}`);

  const { error: animErr } = await client.from('animation_settings').upsert({
    id: status,
    status,
    enable_opening_envelope: payload.animations.enableOpeningEnvelope,
    enable_butterflies: payload.animations.enableButterflies,
    enable_falling_petals: payload.animations.enableFallingPetals,
    enable_three_effects: payload.animations.enableThreeEffects,
    enable_parallax: payload.animations.enableParallax,
    intensity: payload.animations.intensity,
    updated_at: now,
  });
  if (animErr) throw new Error(`Failed saving animation settings: ${animErr.message}`);

  const { error: musicErr } = await client.from('music_settings').upsert({
    id: status,
    status,
    enabled: payload.music.enabled,
    preset: payload.music.preset,
    custom_audio_url: payload.music.customAudioUrl ?? '',
    track_label: payload.music.trackLabel ?? '',
    volume: payload.music.volume,
    updated_at: now,
  });
  if (musicErr) throw new Error(`Failed saving music settings: ${musicErr.message}`);

  // 4. Replace rows strictly for this status ('draft' OR 'published', never touching the other)
  const { error: delEvErr } = await client.from('wedding_events').delete().eq('status', status);
  if (delEvErr) throw new Error(`Failed syncing wedding events: ${delEvErr.message}`);
  if (payload.ceremonies.events.length > 0) {
    const evRows = payload.ceremonies.events.map((ev, idx) => ({
      status,
      day_label: ev.dayLabel ?? '',
      title: ev.title ?? '',
      event_date: ev.dateDisplay ?? '',
      event_time: ev.timeRange ?? '',
      venue_name: ev.venueName ?? '',
      venue_address: ev.venueAddress ?? '',
      description: ev.description ?? '',
      image_url: ev.imageUrl ?? '',
      map_url: ev.mapUrl ?? '',
      atmosphere: ev.atmosphere || 'daylight',
      schedule: ev.schedule ?? [],
      sort_order: typeof ev.sortOrder === 'number' ? ev.sortOrder : idx,
      updated_at: now,
    }));
    const { error: insEvErr } = await client.from('wedding_events').insert(evRows);
    if (insEvErr) throw new Error(`Failed saving wedding events: ${insEvErr.message}`);
  }

  const { error: delStoryErr } = await client.from('couple_story').delete().eq('status', status);
  if (delStoryErr) throw new Error(`Failed syncing story entries: ${delStoryErr.message}`);
  if (payload.story.entries.length > 0) {
    const storyRows = payload.story.entries.map((entry, idx) => ({
      status,
      title: entry.title ?? '',
      milestone_date: entry.milestoneDate ?? '',
      caption: entry.caption ?? '',
      image_url: entry.imageUrl ?? '',
      sort_order: typeof entry.sortOrder === 'number' ? entry.sortOrder : idx,
      updated_at: now,
    }));
    const { error: insStoryErr } = await client.from('couple_story').insert(storyRows);
    if (insStoryErr) throw new Error(`Failed saving couple story: ${insStoryErr.message}`);
  }

  const { error: delGalErr } = await client.from('gallery_images').delete().eq('status', status);
  if (delGalErr) throw new Error(`Failed syncing gallery images: ${delGalErr.message}`);
  if (payload.gallery.images.length > 0) {
    const galRows = payload.gallery.images.map((img, idx) => ({
      status,
      image_url: img.url ?? '',
      caption: img.caption ?? '',
      category: img.category ?? '',
      sort_order: typeof img.sortOrder === 'number' ? img.sortOrder : idx,
    }));
    const { error: insGalErr } = await client.from('gallery_images').insert(galRows);
    if (insGalErr) throw new Error(`Failed saving gallery images: ${insGalErr.message}`);
  }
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
    const [{ data: versionsData, error: verErr }, mediaList] = await Promise.all([
      client
        .from('published_versions')
        .select('*')
        .order('version_number', { ascending: false })
        .limit(20),
      listSupabaseMedia(client),
    ]);
    if (verErr) {
      throw new Error(`Could not load version history from Supabase: ${verErr.message}`);
    }

    if (!data) {
      return {
        cms: buildDefaultCmsState(),
        media: mediaList,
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
    return { cms, media: mediaList, adminEmail: adminEmailCache || 'Admin' };
  }

  try {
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
    if (parsed.isJson && parsed.data && res.ok && parsed.data.cms) {
      return {
        cms: hydrateCmsState(parsed.data.cms),
        media: parsed.data.media || [],
        adminEmail: parsed.data.adminEmail || adminEmailCache || 'Admin',
      };
    }
    if (parsed.isJson && parsed.data?.error) {
      throw new Error(parsed.data.error);
    }
  } catch (err) {
    if (err instanceof Error && !/failed to fetch|network|aborted/i.test(err.message)) {
      throw err;
    }
  }

  return {
    cms: buildDefaultCmsState(),
    media: [],
    adminEmail: adminEmailCache || 'Admin',
  };
}

export async function saveDraftContent(draft: WeddingContent): Promise<CmsState> {
  const hydratedDraft = hydrateWeddingContent(draft);
  const client = getSupabaseClient();
  if (adminSessionProvider === 'supabase' && client) {
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) {
      throw new Error('Your Supabase session has expired. Please sign in again to save changes.');
    }

    const now = new Date().toISOString();
    const { data: existing, error: readErr } = await client
      .from('wedding_settings')
      .select('published_payload, published_translations_ta, published_version_number, last_published_at')
      .eq('id', 'primary')
      .maybeSingle();

    if (readErr) {
      throw new Error(`Could not read existing settings before saving: ${readErr.message}`);
    }

    const { data: savedRow, error } = await client
      .from('wedding_settings')
      .upsert({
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
        updated_by: userData.user.id,
      })
      .select('id, last_draft_saved_at')
      .single();

    if (error || !savedRow) {
      throw new Error(`Failed to save draft to Supabase: ${error?.message || 'Database write rejected.'}`);
    }

    await syncNormalizedSupabaseTables(client, 'draft', hydratedDraft);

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
    const { data: userData } = await client.auth.getUser();
    if (!userData.user) {
      throw new Error('Your Supabase session has expired. Please sign in again to publish.');
    }

    const current = await fetchAdminCmsState();
    const nextVersion = current.cms.publishedVersionNumber + 1;
    const now = new Date().toISOString();
    const { data: savedRow, error: upsertErr } = await client
      .from('wedding_settings')
      .upsert({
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
        updated_by: userData.user.id,
      })
      .select('id, published_version_number')
      .single();

    if (upsertErr || !savedRow) {
      throw new Error(`Failed to publish to Supabase: ${upsertErr?.message || 'Write rejected.'}`);
    }

    await syncNormalizedSupabaseTables(client, 'draft', hydratedDraft);
    await syncNormalizedSupabaseTables(client, 'published', hydratedDraft);

    const { data: vRow, error: verErr } = await client
      .from('published_versions')
      .insert({
        version_number: nextVersion,
        published_at: now,
        published_by: adminEmailCache || userData.user.email || 'Admin',
        note,
        content: hydratedDraft,
      })
      .select('*')
      .single();

    if (verErr) {
      throw new Error(`Published live content, but failed saving version history: ${verErr.message}`);
    }

    const refreshed = await fetchAdminCmsState();
    broadcastPublishEvent(nextVersion);
    return {
      cms: refreshed.cms,
      version: {
        id: String(vRow?.id ?? `v${nextVersion}`),
        versionNumber: nextVersion,
        publishedAt: now,
        publishedBy: adminEmailCache || userData.user.email || 'Admin',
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
    if (current.cms.publishedVersionNumber === 0) {
      throw new Error('No published version exists yet to revert to.');
    }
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
    await syncNormalizedSupabaseTables(client, 'draft', current.cms.published);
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
  if (file.size > 8 * 1024 * 1024) {
    throw new Error('File exceeds the 8 MB upload limit.');
  }
  const client = getSupabaseClient();
  if (adminSessionProvider === 'supabase' && client) {
    const ext = file.name.split('.').pop()?.toLowerCase() || 'bin';
    const pathName = `uploads/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
    const { error } = await client.storage.from('wedding-media').upload(pathName, file, {
      contentType: file.type || undefined,
      upsert: false,
    });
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
    const mediaList = await listSupabaseMedia(client);
    return {
      asset,
      media: mediaList.some((m) => m.id === asset.id) ? mediaList : [asset, ...mediaList],
    };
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
    return listSupabaseMedia(client);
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
// Works with server-side encrypted Express routes AND gracefully on static builds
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
        ? 'Loaded from Render / hosting environment variables (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY).'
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
  } catch (err: unknown) {
    const detail = err instanceof Error ? err.message : 'Network error';
    return {
      ok: false,
      status: 'Connection Failed',
      databaseStatus: 'Unreachable',
      storageStatus: 'Unreachable',
      message: `Could not reach the Supabase project URL (${detail}). Verify your project URL is correct, active, and unpaused.`,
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
  if (adminSessionProvider !== 'supabase') {
    try {
      const res = await fetch('/api/admin/supabase/config', {
        headers: authHeaders(),
        cache: 'no-store',
      });
      const parsed = await safeReadJson<{ config?: SupabaseConfigSummary; error?: string }>(res);
      if (res.ok && parsed.isJson && parsed.data?.config) {
        return parsed.data.config;
      }
    } catch {
      // Server unreachable; fall through safely to static runtime summary
    }
  }

  return buildStaticSupabaseSummary();
}

export async function testSupabaseConnection(payload: {
  useExisting?: boolean;
  projectUrl?: string;
  publishableKey?: string;
}): Promise<{ result: SupabaseTestResult; config: SupabaseConfigSummary }> {
  if (adminSessionProvider !== 'supabase') {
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
      if (res.ok && parsed.isJson && parsed.data?.result && parsed.data?.config) {
        return { result: parsed.data.result, config: parsed.data.config };
      }
    } catch {
      // Server test route unreachable; run direct browser test below
    }
  }

  // Direct Supabase connection test in browser (always works directly against Supabase endpoints)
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
  let serverSavedSummary: SupabaseConfigSummary | null = null;
  if (adminSessionProvider !== 'supabase') {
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
      if (res.ok && parsed.isJson && parsed.data?.config) {
        serverSavedSummary = parsed.data.config;
        if (parsed.data.publicRuntimeConfig) {
          applyRuntimeSupabaseConfig(parsed.data.publicRuntimeConfig);
          broadcastSupabaseConfigChanged();
        }
      }
    } catch {
      // Server route unreachable; fall through to browser-side save
    }
  }

  if (serverSavedSummary) {
    return serverSavedSummary;
  }

  // Direct browser verification & persistent localStorage config for static/Supabase sessions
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
  if (adminSessionProvider !== 'supabase') {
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
      if (res.ok && parsed.isJson && parsed.data?.config) {
        if (parsed.data.publicRuntimeConfig) {
          applyRuntimeSupabaseConfig(parsed.data.publicRuntimeConfig);
          broadcastSupabaseConfigChanged();
        }
        return parsed.data.config;
      }
    } catch {
      // Server unreachable; fall through to client restore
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
  if (adminSessionProvider !== 'supabase') {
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
      if (res.ok && parsed.isJson && parsed.data?.config) {
        if (parsed.data.publicRuntimeConfig) {
          applyRuntimeSupabaseConfig(parsed.data.publicRuntimeConfig);
          broadcastSupabaseConfigChanged();
        }
        return parsed.data.config;
      }
    } catch {
      // Server unreachable; fall through to client clear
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
