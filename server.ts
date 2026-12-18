import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { createEmptyWeddingContent, hydrateWeddingContent } from './src/data/defaultContent.ts';
import type { CmsState, MediaAsset, PublishedVersion, WeddingContent } from './src/types/wedding.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const ROOT_DIR = process.cwd();
const DATA_DIR = path.resolve(ROOT_DIR, 'data');
const STORE_PATH = path.resolve(DATA_DIR, 'cms-store.json');
const UPLOADS_DIR = path.resolve(ROOT_DIR, 'public', 'uploads');

fs.mkdirSync(DATA_DIR, { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

interface AdminAccount {
  email: string;
  salt: string;
  passwordHash: string;
  createdAt: string;
}

interface PersistedStore {
  admin: AdminAccount | null;
  cms: CmsState;
  media: MediaAsset[];
}

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

const SESSION_TTL_MS = 1000 * 60 * 60 * 12; // 12 hours

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  const actual = Buffer.from(hashPassword(password, salt), 'hex');
  const expected = Buffer.from(expectedHash, 'hex');
  if (actual.length !== expected.length) return false;
  return crypto.timingSafeEqual(actual, expected);
}

function signSessionToken(email: string): string {
  const payload = Buffer.from(
    JSON.stringify({ email, exp: Date.now() + SESSION_TTL_MS }),
    'utf8',
  ).toString('base64url');
  const signature = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
}

function verifySessionToken(token: string): { email: string } | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, signature] = parts;
  const expected = crypto
    .createHmac('sha256', SESSION_SECRET)
    .update(payload)
    .digest('base64url');
  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      exp?: number;
    };
    if (!parsed.email || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return { email: parsed.email };
  } catch {
    return null;
  }
}

function deepClone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

const DEFAULT_ADMIN_EMAIL = 'madhan@gmail.com';
const DEFAULT_ADMIN_SALT = '76762944be83e12443cd5a5e1df4100d';
const DEFAULT_ADMIN_HASH = '88fe7ddce93914d1aa1bdb9c081efef49da6a06e55af3dd1b4bc02fad796f96aca41a80246a405e15ac7b5c9a0882110543d7697f0603aca08c9fe5610cfc863';

function createDefaultAdminAccount(): AdminAccount {
  return {
    email: DEFAULT_ADMIN_EMAIL,
    salt: DEFAULT_ADMIN_SALT,
    passwordHash: DEFAULT_ADMIN_HASH,
    createdAt: new Date().toISOString(),
  };
}

function createInitialStore(): PersistedStore {
  return {
    admin: createDefaultAdminAccount(),
    cms: {
      draft: createEmptyWeddingContent(),
      published: createEmptyWeddingContent(),
      hasUnpublishedChanges: false,
      lastDraftSavedAt: '',
      lastPublishedAt: '',
      publishedVersionNumber: 0,
      versions: [],
    },
    media: [],
  };
}

function loadStore(): PersistedStore {
  try {
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as PersistedStore;
      if (parsed && parsed.cms && parsed.cms.published && parsed.cms.draft) {
        parsed.cms.draft = hydrateWeddingContent(parsed.cms.draft);
        parsed.cms.published = hydrateWeddingContent(parsed.cms.published);
        parsed.cms.versions = (parsed.cms.versions || []).map((v) => ({
          ...v,
          content: hydrateWeddingContent(v.content),
        }));
        if (!parsed.admin) {
          parsed.admin = createDefaultAdminAccount();
          saveStore(parsed);
        }
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read CMS store, backing up before re-initializing:', err);
    try {
      if (fs.existsSync(STORE_PATH)) {
        fs.copyFileSync(STORE_PATH, `${STORE_PATH}.corrupt-${Date.now()}.bak`);
      }
    } catch {
      // Ignore backup error
    }
  }
  const fresh = createInitialStore();
  saveStore(fresh);
  return fresh;
}

function saveStore(store: PersistedStore): void {
  const tempPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tempPath, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tempPath, STORE_PATH);
}

let store: PersistedStore = loadStore();

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  try {
    const cfgPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      return JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as FirebaseAppletConfig;
    }
  } catch (err) {
    console.warn('Could not read firebase-applet-config.json:', err);
  }
  return {};
}

const FIREBASE_CONFIG = loadFirebaseAppletConfig();
const GOOGLE_X509_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedFirebaseCerts: Record<string, string> = {};
let cachedFirebaseCertsExpiresAt = 0;

async function getFirebasePublicCerts(forceRefresh = false): Promise<Record<string, string>> {
  if (!forceRefresh && cachedFirebaseCertsExpiresAt > Date.now() && Object.keys(cachedFirebaseCerts).length > 0) {
    return cachedFirebaseCerts;
  }
  const response = await fetch(GOOGLE_X509_CERTS_URL);
  if (!response.ok) {
    throw new Error(`Failed to fetch Google Firebase certs: HTTP ${response.status}`);
  }
  const certs = (await response.json()) as Record<string, string>;
  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  cachedFirebaseCerts = certs;
  cachedFirebaseCertsExpiresAt = Date.now() + Math.max(60, maxAgeSeconds) * 1000;
  return certs;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const normalized = segment.replace(/-/g, '+').replace(/_/g, '/');
    const pad = normalized.length % 4 === 0 ? '' : '='.repeat(4 - (normalized.length % 4));
    const json = Buffer.from(normalized + pad, 'base64').toString('utf8');
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(token: string): Promise<{ uid: string; email: string } | null> {
  const projectId = FIREBASE_CONFIG.projectId;
  if (!projectId) return null;

  const parts = token.split('.');
  if (parts.length !== 3) return null;

  const [headerB64, payloadB64, sigB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  }>(payloadB64);

  if (!header || !payload || header.alg !== 'RS256' || !header.kid) {
    return null;
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (
    payload.aud !== projectId ||
    payload.iss !== `https://securetoken.google.com/${projectId}` ||
    !payload.sub ||
    typeof payload.exp !== 'number' ||
    payload.exp <= nowSec ||
    typeof payload.iat !== 'number' ||
    payload.iat > nowSec + 300 ||
    payload.email_verified !== true ||
    !payload.email
  ) {
    return null;
  }

  try {
    let certs = await getFirebasePublicCerts(false);
    if (!certs[header.kid]) {
      certs = await getFirebasePublicCerts(true);
    }
    const cert = certs[header.kid];
    if (!cert) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();

    const sigNormalized = sigB64.replace(/-/g, '+').replace(/_/g, '/');
    const sigPad = sigNormalized.length % 4 === 0 ? '' : '='.repeat(4 - (sigNormalized.length % 4));
    const sigBuffer = Buffer.from(sigNormalized + sigPad, 'base64');

    if (!verifier.verify(cert, sigBuffer)) {
      return null;
    }

    const email = payload.email.trim().toLowerCase();
    const envEmail = (process.env.ADMIN_EMAIL?.trim() || '').toLowerCase();
    const isBootstrapped =
      email === DEFAULT_ADMIN_EMAIL ||
      email === 'smitsmit0012@gmail.com' ||
      (Boolean(envEmail) && email === envEmail) ||
      (Boolean(store.admin?.email) && email === store.admin?.email.toLowerCase());

    if (isBootstrapped) {
      return { uid: payload.sub, email };
    }

    // Check /admins/{uid} document in Firestore using the verified caller's ID token
    const dbId = FIREBASE_CONFIG.firestoreDatabaseId || '(default)';
    const adminDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(dbId)}/documents/admins/${encodeURIComponent(payload.sub)}`;
    const fsRes = await fetch(adminDocUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (fsRes.ok) {
      return { uid: payload.sub, email };
    }

    return null;
  } catch {
    return null;
  }
}

function isValidSafeUrl(value: string): boolean {
  if (!value) return true;
  if (value.startsWith('/uploads/') || value.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function sanitizeContentUrls(content: WeddingContent): WeddingContent {
  const safe = hydrateWeddingContent(deepClone(content));
  if (!isValidSafeUrl(safe.couple.heroButterflyImage)) {
    safe.couple.heroButterflyImage = '';
  }
  safe.story.entries = safe.story.entries.map((entry) => ({
    ...entry,
    imageUrl: isValidSafeUrl(entry.imageUrl) ? entry.imageUrl : '',
  }));
  safe.ceremonies.events = safe.ceremonies.events.map((ev) => ({
    ...ev,
    imageUrl: isValidSafeUrl(ev.imageUrl) ? ev.imageUrl : '',
    mapUrl: isValidSafeUrl(ev.mapUrl) ? ev.mapUrl : '',
  }));
  safe.gallery.images = safe.gallery.images.map((img) => ({
    ...img,
    url: isValidSafeUrl(img.url) ? img.url : '',
  }));
  if (safe.translations?.ta) {
    const ta = safe.translations.ta;
    if (!isValidSafeUrl(ta.couple.heroButterflyImage)) {
      ta.couple.heroButterflyImage = safe.couple.heroButterflyImage;
    }
    ta.story.entries = ta.story.entries.map((entry) => ({
      ...entry,
      imageUrl: isValidSafeUrl(entry.imageUrl) ? entry.imageUrl : '',
    }));
    ta.ceremonies.events = ta.ceremonies.events.map((ev) => ({
      ...ev,
      imageUrl: isValidSafeUrl(ev.imageUrl) ? ev.imageUrl : '',
      mapUrl: isValidSafeUrl(ev.mapUrl) ? ev.mapUrl : '',
    }));
    ta.gallery.images = ta.gallery.images.map((img) => ({
      ...img,
      url: isValidSafeUrl(img.url) ? img.url : '',
    }));
  }
  if (!isValidSafeUrl(safe.music.customAudioUrl)) {
    safe.music.customAudioUrl = '';
  }
  return safe;
}

const ALLOWED_MIME_TYPES = new Map<string, string>([
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/gif', '.gif'],
  ['audio/mpeg', '.mp3'],
  ['audio/wav', '.wav'],
  ['audio/ogg', '.ogg'],
  ['audio/mp4', '.m4a'],
]);

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => {
      cb(null, UPLOADS_DIR);
    },
    filename: (_req, file, cb) => {
      const ext = ALLOWED_MIME_TYPES.get(file.mimetype) ?? '.bin';
      const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      cb(null, safeName);
    },
  }),
  limits: {
    fileSize: 8 * 1024 * 1024, // 8 MB
  },
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Unsupported file type. Upload JPG, PNG, WebP, GIF, MP3, WAV, or OGG.'));
    }
  },
});

interface AdminRequest extends Request {
  adminEmail?: string;
}

async function requireAdminAuth(req: AdminRequest, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const serverVerified = verifySessionToken(token);
  if (serverVerified) {
    req.adminEmail = serverVerified.email;
    next();
    return;
  }

  const firebaseVerified = await verifyFirebaseIdToken(token);
  if (firebaseVerified) {
    req.adminEmail = firebaseVerified.email;
    next();
    return;
  }

  res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  // Serve uploaded media cleanly
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '7d' }));

  // =========================================================================
  // PUBLIC API (Strictly returns ONLY published wedding content)
  // =========================================================================
  app.get('/api/public/content', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const isPublished = store.cms.publishedVersionNumber > 0;
    res.json({
      content: isPublished ? store.cms.published : null,
      versionNumber: isPublished ? store.cms.publishedVersionNumber : 0,
      lastPublishedAt: isPublished ? store.cms.lastPublishedAt : '',
      isPublished,
    });
  });

  // =========================================================================
  // ADMIN AUTHENTICATION ROUTES
  // =========================================================================
  app.get('/api/admin/auth/status', (_req, res) => {
    res.json({
      needsSetup: false,
      configuredViaEnv: true,
      adminEmailHint: store.admin?.email || DEFAULT_ADMIN_EMAIL,
    });
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !email.includes('@') || email.length > 120) {
      res.status(400).json({ error: 'Please enter a valid administrator email.' });
      return;
    }
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 6 and 128 characters.' });
      return;
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(password, salt);
    store.admin = {
      email,
      salt,
      passwordHash,
      createdAt: new Date().toISOString(),
    };
    saveStore(store);
    const token = signSessionToken(email);
    res.json({ token, email });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Please enter both your email and password.' });
      return;
    }

    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    const envEmail = (process.env.ADMIN_EMAIL?.trim() || '').toLowerCase();

    // 1. Check against store.admin (customized or default)
    if (store.admin) {
      const isStoreEmail = email === store.admin.email.toLowerCase();
      const isStorePass = verifyPassword(password, store.admin.salt, store.admin.passwordHash);
      if (isStoreEmail && isStorePass) {
        const token = signSessionToken(store.admin.email);
        res.json({ token, email: store.admin.email });
        return;
      }
    }

    // 2. Check default credentials (madhan@gmail.com / madhan123*)
    const isDefaultPass = verifyPassword(password, DEFAULT_ADMIN_SALT, DEFAULT_ADMIN_HASH);
    const isAllowedDefaultUser =
      email === DEFAULT_ADMIN_EMAIL ||
      email === 'smitsmit0012@gmail.com' ||
      (envEmail && email === envEmail) ||
      (store.admin && email === store.admin.email.toLowerCase());

    if (isAllowedDefaultUser && isDefaultPass) {
      const sessionEmail = store.admin?.email || email;
      const token = signSessionToken(sessionEmail);
      res.json({ token, email: sessionEmail });
      return;
    }

    // 3. Check environment variable credentials
    if (envPassword) {
      const providedBuf = Buffer.from(password, 'utf8');
      const expectedBuf = Buffer.from(envPassword, 'utf8');
      const envPasswordMatch =
        providedBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(providedBuf, expectedBuf);

      if (
        envPasswordMatch &&
        (email === envEmail ||
          email === DEFAULT_ADMIN_EMAIL ||
          email === 'smitsmit0012@gmail.com' ||
          (store.admin && email === store.admin.email.toLowerCase()))
      ) {
        const sessionEmail = store.admin?.email || email;
        const token = signSessionToken(sessionEmail);
        res.json({ token, email: sessionEmail });
        return;
      }
    }

    res.status(401).json({ error: 'Invalid email or password.' });
  });

  app.post('/api/admin/auth/change-credentials', requireAdminAuth, (req: AdminRequest, res) => {
    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newEmail =
      typeof req.body?.newEmail === 'string'
        ? req.body.newEmail.trim().toLowerCase()
        : store.admin?.email || DEFAULT_ADMIN_EMAIL;
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!newEmail || !newEmail.includes('@') || newEmail.length > 120) {
      res.status(400).json({ error: 'Please enter a valid administrator email.' });
      return;
    }

    if (newPassword && (newPassword.length < 6 || newPassword.length > 128)) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }

    const envPassword = process.env.ADMIN_PASSWORD?.trim();

    let isCurrentValid = false;
    if (store.admin && verifyPassword(currentPassword, store.admin.salt, store.admin.passwordHash)) {
      isCurrentValid = true;
    } else if (verifyPassword(currentPassword, DEFAULT_ADMIN_SALT, DEFAULT_ADMIN_HASH)) {
      isCurrentValid = true;
    } else if (envPassword) {
      const providedBuf = Buffer.from(currentPassword, 'utf8');
      const expectedBuf = Buffer.from(envPassword, 'utf8');
      if (providedBuf.length === expectedBuf.length && crypto.timingSafeEqual(providedBuf, expectedBuf)) {
        isCurrentValid = true;
      }
    }

    if (!isCurrentValid) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    const nextSalt = newPassword ? crypto.randomBytes(16).toString('hex') : (store.admin?.salt || DEFAULT_ADMIN_SALT);
    const nextHash = newPassword ? hashPassword(newPassword, nextSalt) : (store.admin?.passwordHash || DEFAULT_ADMIN_HASH);

    store.admin = {
      email: newEmail,
      salt: nextSalt,
      passwordHash: nextHash,
      createdAt: store.admin?.createdAt || new Date().toISOString(),
    };
    saveStore(store);

    const token = signSessionToken(newEmail);
    res.json({ success: true, email: newEmail, token });
  });

  // =========================================================================
  // PROTECTED ADMIN CMS ROUTES
  // =========================================================================
  app.get('/api/admin/state', requireAdminAuth, (req: AdminRequest, res) => {
    res.json({
      cms: store.cms,
      media: store.media,
      adminEmail: req.adminEmail,
    });
  });

  app.put('/api/admin/draft', requireAdminAuth, (req: AdminRequest, res) => {
    const incoming = req.body?.draft as WeddingContent | undefined;
    if (!incoming || !incoming.couple || !incoming.dates || !incoming.ceremonies) {
      res.status(400).json({ error: 'Invalid wedding content payload.' });
      return;
    }
    const sanitized = sanitizeContentUrls(incoming);
    const now = new Date().toISOString();
    store.cms.draft = sanitized;
    store.cms.lastDraftSavedAt = now;
    store.cms.hasUnpublishedChanges =
      JSON.stringify(store.cms.draft) !== JSON.stringify(store.cms.published);
    saveStore(store);
    res.json({ cms: store.cms });
  });

  app.post('/api/admin/publish', requireAdminAuth, (req: AdminRequest, res) => {
    const note =
      typeof req.body?.note === 'string' && req.body.note.trim()
        ? req.body.note.trim().slice(0, 140)
        : 'Published live update';
    const incomingDraft = req.body?.draft as WeddingContent | undefined;
    if (incomingDraft && incomingDraft.couple && incomingDraft.dates) {
      store.cms.draft = sanitizeContentUrls(incomingDraft);
    }

    const now = new Date().toISOString();
    const nextVersionNumber = store.cms.publishedVersionNumber + 1;
    const snapshot = deepClone(store.cms.draft);

    const version: PublishedVersion = {
      id: `v${nextVersionNumber}-${Date.now()}`,
      versionNumber: nextVersionNumber,
      publishedAt: now,
      publishedBy: req.adminEmail || 'Admin',
      note,
      content: snapshot,
    };

    store.cms.published = deepClone(snapshot);
    store.cms.publishedVersionNumber = nextVersionNumber;
    store.cms.lastPublishedAt = now;
    store.cms.lastDraftSavedAt = now;
    store.cms.hasUnpublishedChanges = false;
    store.cms.versions = [version, ...store.cms.versions].slice(0, 20);
    saveStore(store);

    res.json({ cms: store.cms, version });
  });

  app.post('/api/admin/restore/:versionId', requireAdminAuth, (req: AdminRequest, res) => {
    const { versionId } = req.params;
    const found = store.cms.versions.find((v) => v.id === versionId);
    if (!found) {
      res.status(404).json({ error: 'Version not found.' });
      return;
    }
    const now = new Date().toISOString();
    store.cms.draft = deepClone(found.content);
    store.cms.lastDraftSavedAt = now;
    store.cms.hasUnpublishedChanges =
      JSON.stringify(store.cms.draft) !== JSON.stringify(store.cms.published);
    saveStore(store);
    res.json({ cms: store.cms });
  });

  app.post('/api/admin/reset-draft', requireAdminAuth, (_req: AdminRequest, res) => {
    store.cms.draft = deepClone(store.cms.published);
    store.cms.hasUnpublishedChanges = false;
    store.cms.lastDraftSavedAt = new Date().toISOString();
    saveStore(store);
    res.json({ cms: store.cms });
  });

  app.post('/api/admin/upload', requireAdminAuth, (req: AdminRequest, res) => {
    upload.single('file')(req, res, (err: unknown) => {
      if (err) {
        const message = err instanceof Error ? err.message : 'File upload failed';
        res.status(400).json({ error: message });
        return;
      }
      if (!req.file) {
        res.status(400).json({ error: 'No file uploaded.' });
        return;
      }
      const asset: MediaAsset = {
        id: `media-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
        name: req.file.originalname.slice(0, 80),
        url: `/uploads/${req.file.filename}`,
        mimeType: req.file.mimetype,
        size: req.file.size,
        uploadedAt: new Date().toISOString(),
      };
      store.media = [asset, ...store.media];
      saveStore(store);
      res.json({ asset, media: store.media });
    });
  });

  app.delete('/api/admin/media/:id', requireAdminAuth, (req: AdminRequest, res) => {
    const { id } = req.params;
    const target = store.media.find((m) => m.id === id);
    const queryUrl = typeof req.query?.url === 'string' ? req.query.url : '';
    const candidateUrl = target?.url || (queryUrl.startsWith('/uploads/') ? queryUrl : '');

    // Only delete physical file if strictly confined inside UPLOADS_DIR
    if (candidateUrl.startsWith('/uploads/')) {
      const fileName = path.basename(candidateUrl);
      const resolved = path.resolve(UPLOADS_DIR, fileName);
      if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
        try {
          fs.unlinkSync(resolved);
        } catch (unlinkErr) {
          console.error('Failed to remove uploaded file:', unlinkErr);
        }
      }
    }

    if (target) {
      store.media = store.media.filter((m) => m.id !== id);
      saveStore(store);
    }
    res.json({ media: store.media });
  });

  // =========================================================================
  // VITE / STATIC SPA SERVING
  // =========================================================================
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Wedding Invitation CMS server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
