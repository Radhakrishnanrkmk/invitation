import { signInWithPopup, signOut, onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import {
  createEmptyWeddingContent,
  hasWeddingContent,
  hydrateWeddingContent,
} from '../data/defaultContent.ts';
import type { CmsState, MediaAsset, PublishedVersion, WeddingContent } from '../types/wedding.ts';
import {
  auth,
  db,
  FIREBASE_APP_CONFIG,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebase.ts';

const SERVER_SESSION_KEY = 'velvet_seal_admin_session';
const PUBLISH_CHANNEL = 'velvet-seal-wedding-publish';
const BOOTSTRAPPED_ADMIN_EMAILS = new Set(['smitsmit0012@gmail.com', 'madhan@gmail.com']);

let adminToken: string | null = null;
let adminEmailCache: string | null = null;
let adminSessionProvider: 'server' | 'firebase' | null = null;

function toPlainFirestoreObject<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function saveServerSession(token: string, email: string): void {
  adminToken = token;
  adminEmailCache = email;
  adminSessionProvider = 'server';
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(SERVER_SESSION_KEY, JSON.stringify({ token, email, at: Date.now() }));
    }
  } catch {
    // Ignore storage issues in restricted browsers
  }
}

function clearStoredServerSession(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(SERVER_SESSION_KEY);
    }
  } catch {
    // Ignore storage issues
  }
}

function getStoredServerSession(): { token: string; email: string } | null {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(SERVER_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed?.token && typeof parsed.token === 'string' && parsed?.email) {
        return { token: parsed.token, email: String(parsed.email) };
      }
    }
  } catch {
    // Ignore storage issues
  }
  return null;
}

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

export function subscribePublishEvents(onPublished: () => void): () => void {
  try {
    if (typeof BroadcastChannel === 'undefined') return () => {};
    const ch = new BroadcastChannel(PUBLISH_CHANNEL);
    ch.onmessage = (event) => {
      if (event.data?.type === 'PUBLISHED') {
        onPublished();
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
  provider: 'server' | 'firebase' | null;
} {
  return { token: adminToken, email: adminEmailCache, provider: adminSessionProvider };
}

export async function clearAdminSession(): Promise<void> {
  adminToken = null;
  adminEmailCache = null;
  adminSessionProvider = null;
  clearStoredServerSession();
  try {
    if (auth.currentUser) {
      await signOut(auth);
    }
  } catch {
    // Ignore signOut errors while clearing local state
  }
}

async function ensureFirebaseAdminAuthorization(user: User): Promise<string> {
  const email = (user.email || '').trim().toLowerCase();
  if (!email || !user.emailVerified) {
    await signOut(auth).catch(() => undefined);
    throw new Error('A verified Google email address is required to access the CMS.');
  }

  const adminPath = `admins/${user.uid}`;
  let existsInAdmins = false;
  try {
    const adminSnap = await getDoc(doc(db, 'admins', user.uid));
    existsInAdmins = adminSnap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, adminPath);
  }

  if (existsInAdmins) {
    return email;
  }

  if (BOOTSTRAPPED_ADMIN_EMAILS.has(email)) {
    try {
      await setDoc(doc(db, 'admins', user.uid), {
        uid: user.uid,
        email: email.slice(0, 120),
        role: 'super_admin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return email;
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, adminPath);
    }
  }

  await signOut(auth).catch(() => undefined);
  throw new Error(
    `Google account "${email}" is not authorized as an administrator for this wedding CMS.`,
  );
}

export interface RestoreSessionResult {
  authenticated: boolean;
  email: string | null;
  error?: string;
}

export async function restoreAdminSession(): Promise<RestoreSessionResult> {
  try {
    await auth.authStateReady();
    if (auth.currentUser) {
      const email = await ensureFirebaseAdminAuthorization(auth.currentUser);
      adminToken = await auth.currentUser.getIdToken();
      adminEmailCache = email;
      adminSessionProvider = 'firebase';
      clearStoredServerSession();
      return { authenticated: true, email };
    }
  } catch (err) {
    adminToken = null;
    adminEmailCache = null;
    adminSessionProvider = null;
    return {
      authenticated: false,
      email: null,
      error: err instanceof Error ? err.message : 'Unable to verify Firebase administrator session.',
    };
  }

  // Restore stored built-in server administrator session if available
  const stored = getStoredServerSession();
  if (stored) {
    try {
      const res = await fetch('/api/admin/state', {
        headers: { Authorization: `Bearer ${stored.token}` },
        cache: 'no-store',
      });
      if (res.ok) {
        adminToken = stored.token;
        adminEmailCache = stored.email;
        adminSessionProvider = 'server';
        return { authenticated: true, email: stored.email };
      }
      clearStoredServerSession();
    } catch {
      adminToken = stored.token;
      adminEmailCache = stored.email;
      adminSessionProvider = 'server';
      return { authenticated: true, email: stored.email };
    }
  }

  if (adminToken && adminEmailCache && adminSessionProvider === 'server') {
    return { authenticated: true, email: adminEmailCache };
  }

  adminToken = null;
  adminEmailCache = null;
  adminSessionProvider = null;
  return { authenticated: false, email: null };
}

export function subscribeAdminAuthChanges(onAuthChange: (email: string | null) => void): () => void {
  return onAuthStateChanged(auth, (user) => {
    if (!user) {
      if (adminSessionProvider === 'firebase') {
        adminToken = null;
        adminEmailCache = null;
        adminSessionProvider = null;
        onAuthChange(null);
      }
      return;
    }

    void (async () => {
      try {
        const email = await ensureFirebaseAdminAuthorization(user);
        adminToken = await user.getIdToken();
        adminEmailCache = email;
        adminSessionProvider = 'firebase';
        clearStoredServerSession();
        onAuthChange(email);
      } catch {
        if (adminSessionProvider === 'firebase') {
          adminToken = null;
          adminEmailCache = null;
          adminSessionProvider = null;
        }
        onAuthChange(null);
      }
    })();
  });
}

async function getBearerHeaders(extra: Record<string, string> = {}): Promise<HeadersInit> {
  const headers: Record<string, string> = { ...extra };
  if (adminSessionProvider === 'firebase' && auth.currentUser) {
    const freshToken = await auth.currentUser.getIdToken();
    adminToken = freshToken;
    headers.Authorization = `Bearer ${freshToken}`;
  } else if (adminToken) {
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
  const publicPath = 'public_wedding_site/primary';
  try {
    const snap = await getDoc(doc(db, 'public_wedding_site', 'primary'));
    if (snap.exists()) {
      const data = snap.data() as {
        isPublished?: boolean;
        versionNumber?: number;
        lastPublishedAt?: string;
        content?: WeddingContent;
      };
      if (data.isPublished && Number(data.versionNumber ?? 0) > 0 && data.content) {
        const hydrated = hydrateWeddingContent(data.content);
        if (hasWeddingContent(hydrated)) {
          return {
            content: hydrated,
            versionNumber: Number(data.versionNumber ?? 1),
            lastPublishedAt: String(data.lastPublishedAt ?? ''),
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
  } catch (error) {
    // Log structured Firestore error; fall through cleanly to server check or empty state
    try {
      handleFirestoreError(error, OperationType.GET, publicPath);
    } catch {
      // Fall through cleanly for public guests if Firestore is temporarily offline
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
    }
  } catch {
    // Express API unavailable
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
  mode: 'firebase' | 'server';
  projectId?: string;
  databaseId?: string;
}

export async function fetchAdminAuthStatus(): Promise<AuthStatusResponse> {
  return {
    needsSetup: false,
    configuredViaEnv: true,
    adminEmailHint: 'smitsmit0012@gmail.com',
    mode: 'firebase',
    projectId: FIREBASE_APP_CONFIG.projectId,
    databaseId: FIREBASE_APP_CONFIG.firestoreDatabaseId,
  };
}

export async function loginWithGoogle(): Promise<{ email: string }> {
  let user: User;
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    user = cred.user;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Google Sign-In failed.';
    if (/popup-closed-by-user/i.test(message)) {
      throw new Error('Google Sign-In popup was closed before finishing.');
    }
    if (/popup-blocked/i.test(message)) {
      throw new Error('Popup was blocked by your browser. Please allow popups and try again.');
    }
    throw new Error(message);
  }

  const email = await ensureFirebaseAdminAuthorization(user);
  adminToken = await user.getIdToken();
  adminEmailCache = email;
  adminSessionProvider = 'firebase';
  clearStoredServerSession();
  return { email };
}

export async function loginAdmin(email: string, password: string): Promise<{ email: string }> {
  const normalizedEmail = email.trim().toLowerCase();
  const res = await fetch('/api/admin/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: normalizedEmail, password }),
  });
  const parsed = await safeReadJson<{ token?: string; email?: string; error?: string }>(res);
  if (!parsed.isJson || !parsed.data) {
    throw new Error('Built-in server login API is unavailable.');
  }
  if (!res.ok || !parsed.data.token || !parsed.data.email) {
    throw new Error(parsed.data.error || 'Invalid email or password.');
  }
  saveServerSession(parsed.data.token, parsed.data.email);
  return { email: parsed.data.email };
}

export async function changeAdminCredentials(payload: {
  currentPassword: string;
  newEmail: string;
  newPassword?: string;
}): Promise<{ email: string; message?: string }> {
  if (adminSessionProvider === 'firebase') {
    throw new Error(
      'You are signed in via Firebase Google Authentication. Manage your password and security settings in your Google Account.',
    );
  }

  const normalizedEmail = payload.newEmail.trim().toLowerCase();
  const res = await fetch('/api/admin/auth/change-credentials', {
    method: 'POST',
    headers: await getBearerHeaders({ 'Content-Type': 'application/json' }),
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
  saveServerSession(parsed.data.token, parsed.data.email);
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

async function listFirestoreMediaAssets(): Promise<MediaAsset[]> {
  const path = 'media_assets';
  try {
    const q = query(collection(db, 'media_assets'), limit(100));
    const snapshot = await getDocs(q);
    const items = snapshot.docs.map((docSnap) => {
      const data = docSnap.data() as {
        name?: string;
        url?: string;
        mimeType?: string;
        size?: number;
        uploadedAt?: string;
      };
      return {
        id: docSnap.id,
        name: String(data.name || 'media-file'),
        url: String(data.url || ''),
        mimeType: String(data.mimeType || 'image/jpeg'),
        size: Number(data.size ?? 0),
        uploadedAt: String(data.uploadedAt || ''),
      };
    });
    return items.sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAdminCmsState(): Promise<{
  cms: CmsState;
  media: MediaAsset[];
  adminEmail: string;
}> {
  if (adminSessionProvider === 'firebase' && auth.currentUser) {
    const cmsPath = 'wedding_cms/primary';
    let cmsSnap;
    try {
      cmsSnap = await getDoc(doc(db, 'wedding_cms', 'primary'));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, cmsPath);
    }

    let versions: PublishedVersion[] = [];
    if (cmsSnap.exists()) {
      const versionsPath = 'wedding_cms/primary/versions';
      try {
        const vQuery = query(
          collection(db, 'wedding_cms', 'primary', 'versions'),
          orderBy('versionNumber', 'desc'),
          limit(20),
        );
        const vSnaps = await getDocs(vQuery);
        versions = vSnaps.docs.map((vDoc) => {
          const vData = vDoc.data() as {
            versionNumber?: number;
            publishedAt?: string;
            publishedBy?: string;
            note?: string;
            content?: WeddingContent;
          };
          return {
            id: vDoc.id,
            versionNumber: Number(vData.versionNumber ?? 0),
            publishedAt: String(vData.publishedAt ?? ''),
            publishedBy: String(vData.publishedBy ?? 'Admin'),
            note: String(vData.note ?? ''),
            content: hydrateWeddingContent(vData.content),
          };
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, versionsPath);
      }
    }

    const mediaList = await listFirestoreMediaAssets();

    if (!cmsSnap.exists()) {
      return {
        cms: buildDefaultCmsState(),
        media: mediaList,
        adminEmail: adminEmailCache || auth.currentUser.email || 'Admin',
      };
    }

    const data = cmsSnap.data() as {
      draft?: WeddingContent;
      published?: WeddingContent;
      hasUnpublishedChanges?: boolean;
      lastDraftSavedAt?: string;
      lastPublishedAt?: string;
      publishedVersionNumber?: number;
    };

    const cms = hydrateCmsState({
      draft: data.draft || createEmptyWeddingContent(),
      published: data.published || createEmptyWeddingContent(),
      hasUnpublishedChanges: Boolean(data.hasUnpublishedChanges),
      lastDraftSavedAt: String(data.lastDraftSavedAt || ''),
      lastPublishedAt:
        Number(data.publishedVersionNumber ?? 0) > 0 ? String(data.lastPublishedAt || '') : '',
      publishedVersionNumber: Number(data.publishedVersionNumber ?? 0),
      versions,
    });

    return {
      cms,
      media: mediaList,
      adminEmail: adminEmailCache || auth.currentUser.email || 'Admin',
    };
  }

  const res = await fetch('/api/admin/state', {
    headers: await getBearerHeaders(),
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

  return {
    cms: buildDefaultCmsState(),
    media: [],
    adminEmail: adminEmailCache || 'Admin',
  };
}

export async function saveDraftContent(draft: WeddingContent): Promise<CmsState> {
  const hydratedDraft = toPlainFirestoreObject(hydrateWeddingContent(draft));

  if (adminSessionProvider === 'firebase') {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      throw new Error('Your Firebase session has expired. Please sign in with Google again.');
    }

    const cmsPath = 'wedding_cms/primary';
    let existingSnap;
    try {
      existingSnap = await getDoc(doc(db, 'wedding_cms', 'primary'));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, cmsPath);
    }

    const existingData = existingSnap.exists()
      ? (existingSnap.data() as {
          published?: WeddingContent;
          publishedVersionNumber?: number;
          lastPublishedAt?: string;
        })
      : null;

    const now = new Date().toISOString();
    const currentPublished = toPlainFirestoreObject(
      hydrateWeddingContent(existingData?.published || createEmptyWeddingContent()),
    );
    const hasChanges = JSON.stringify(hydratedDraft) !== JSON.stringify(currentPublished);

    try {
      await setDoc(doc(db, 'wedding_cms', 'primary'), {
        draft: hydratedDraft,
        published: currentPublished,
        hasUnpublishedChanges: hasChanges,
        lastDraftSavedAt: now,
        lastPublishedAt: String(existingData?.lastPublishedAt || ''),
        publishedVersionNumber: Number(existingData?.publishedVersionNumber ?? 0),
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, cmsPath);
    }

    const refreshed = await fetchAdminCmsState();
    return refreshed.cms;
  }

  const res = await fetch('/api/admin/draft', {
    method: 'PUT',
    headers: await getBearerHeaders({ 'Content-Type': 'application/json' }),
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
  const hydratedDraft = toPlainFirestoreObject(hydrateWeddingContent(draft));

  if (adminSessionProvider === 'firebase') {
    const user = auth.currentUser;
    if (!user) {
      throw new Error('Your Firebase session has expired. Please sign in with Google again.');
    }

    const current = await fetchAdminCmsState();
    const nextVersion = current.cms.publishedVersionNumber + 1;
    const now = new Date().toISOString();
    const cleanNote = (note || '').trim().slice(0, 200) || `Published update v${nextVersion}`;
    const publishedBy = (adminEmailCache || user.email || 'Admin').slice(0, 120);
    const versionId = `v${nextVersion}-${Date.now()}`;

    const batch = writeBatch(db);

    batch.set(doc(db, 'wedding_cms', 'primary'), {
      draft: hydratedDraft,
      published: hydratedDraft,
      hasUnpublishedChanges: false,
      lastDraftSavedAt: now,
      lastPublishedAt: now,
      publishedVersionNumber: nextVersion,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });

    batch.set(doc(db, 'public_wedding_site', 'primary'), {
      versionNumber: nextVersion,
      isPublished: true,
      lastPublishedAt: now,
      content: hydratedDraft,
      updatedAt: serverTimestamp(),
      updatedBy: user.uid,
    });

    batch.set(doc(db, 'wedding_cms', 'primary', 'versions', versionId), {
      versionNumber: nextVersion,
      publishedAt: now,
      publishedBy,
      note: cleanNote,
      content: hydratedDraft,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'wedding_cms/primary');
    }

    const refreshed = await fetchAdminCmsState();
    broadcastPublishEvent(nextVersion);
    return {
      cms: refreshed.cms,
      version: {
        id: versionId,
        versionNumber: nextVersion,
        publishedAt: now,
        publishedBy,
        note: cleanNote,
        content: hydratedDraft,
      },
    };
  }

  const res = await fetch('/api/admin/publish', {
    method: 'POST',
    headers: await getBearerHeaders({ 'Content-Type': 'application/json' }),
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
  if (adminSessionProvider === 'firebase') {
    const versionPath = `wedding_cms/primary/versions/${versionId}`;
    let vSnap;
    try {
      vSnap = await getDoc(doc(db, 'wedding_cms', 'primary', 'versions', versionId));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, versionPath);
    }

    if (!vSnap.exists()) {
      throw new Error('Selected historical version was not found.');
    }
    const vData = vSnap.data() as { content?: WeddingContent };
    if (!vData.content) {
      throw new Error('Selected version has no content snapshot.');
    }
    return saveDraftContent(vData.content);
  }

  const res = await fetch(`/api/admin/restore/${encodeURIComponent(versionId)}`, {
    method: 'POST',
    headers: await getBearerHeaders(),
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
  if (adminSessionProvider === 'firebase') {
    const uid = auth.currentUser?.uid;
    if (!uid) {
      throw new Error('Your Firebase session has expired. Please sign in with Google again.');
    }
    const current = await fetchAdminCmsState();
    if (current.cms.publishedVersionNumber === 0) {
      throw new Error('No published version exists yet to revert to.');
    }

    const now = new Date().toISOString();
    const publishedPlain = toPlainFirestoreObject(current.cms.published);
    const cmsPath = 'wedding_cms/primary';
    try {
      await setDoc(doc(db, 'wedding_cms', 'primary'), {
        draft: publishedPlain,
        published: publishedPlain,
        hasUnpublishedChanges: false,
        lastDraftSavedAt: now,
        lastPublishedAt: current.cms.lastPublishedAt || now,
        publishedVersionNumber: current.cms.publishedVersionNumber,
        updatedAt: serverTimestamp(),
        updatedBy: uid,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, cmsPath);
    }
    const refreshed = await fetchAdminCmsState();
    return refreshed.cms;
  }

  const res = await fetch('/api/admin/reset-draft', {
    method: 'POST',
    headers: await getBearerHeaders(),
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

  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/admin/upload', {
    method: 'POST',
    headers: await getBearerHeaders(),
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

  const uploadedAsset = parsed.data.asset;

  if (adminSessionProvider === 'firebase' && auth.currentUser) {
    const uid = auth.currentUser.uid;
    const docId = uploadedAsset.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || `media-${Date.now()}`;
    const assetPath = `media_assets/${docId}`;
    try {
      await setDoc(doc(db, 'media_assets', docId), {
        name: uploadedAsset.name.slice(0, 120),
        url: uploadedAsset.url.slice(0, 500),
        mimeType: (uploadedAsset.mimeType || 'image/jpeg').slice(0, 80),
        size: Math.max(0, Number(uploadedAsset.size || 0)),
        uploadedAt: uploadedAsset.uploadedAt || new Date().toISOString(),
        uploadedBy: uid,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, assetPath);
    }

    const mediaList = await listFirestoreMediaAssets();
    return {
      asset: { ...uploadedAsset, id: docId },
      media: mediaList,
    };
  }

  return { asset: uploadedAsset, media: parsed.data.media || [] };
}

export async function deleteMediaAsset(id: string): Promise<MediaAsset[]> {
  if (adminSessionProvider === 'firebase') {
    const docPath = `media_assets/${id}`;
    let fileUrl = '';
    try {
      const snap = await getDoc(doc(db, 'media_assets', id));
      if (snap.exists()) {
        fileUrl = String((snap.data() as { url?: string }).url || '');
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, docPath);
    }

    try {
      const queryUrl = fileUrl ? `?url=${encodeURIComponent(fileUrl)}` : '';
      await fetch(`/api/admin/media/${encodeURIComponent(id)}${queryUrl}`, {
        method: 'DELETE',
        headers: await getBearerHeaders(),
      });
    } catch {
      // Physical file cleanup is best-effort if missing
    }

    try {
      await deleteDoc(doc(db, 'media_assets', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, docPath);
    }

    return listFirestoreMediaAssets();
  }

  const res = await fetch(`/api/admin/media/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: await getBearerHeaders(),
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

export async function checkFirebaseDatabaseHealth(): Promise<{
  projectId: string;
  firestoreDatabaseId: string;
  authDomain: string;
  ok: boolean;
  offline: boolean;
  latencyMs: number;
  error?: string;
}> {
  const result = await testFirestoreConnection();
  return {
    projectId: FIREBASE_APP_CONFIG.projectId,
    firestoreDatabaseId: FIREBASE_APP_CONFIG.firestoreDatabaseId,
    authDomain: FIREBASE_APP_CONFIG.authDomain,
    ...result,
  };
}
