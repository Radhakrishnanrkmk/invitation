import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { DEFAULT_WEDDING_CONTENT, hydrateWeddingContent } from './src/data/defaultContent.ts';
import { SupabaseConfigManager } from './src/server/supabaseConfigStore.ts';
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

function createInitialStore(): PersistedStore {
  const now = new Date().toISOString();
  const initialContent = deepClone(DEFAULT_WEDDING_CONTENT);
  const initialVersion: PublishedVersion = {
    id: `v1-${Date.now()}`,
    versionNumber: 1,
    publishedAt: now,
    publishedBy: 'Initial Seed',
    note: 'Initial wedding invitation release',
    content: deepClone(initialContent),
  };
  return {
    admin: null,
    cms: {
      draft: deepClone(initialContent),
      published: deepClone(initialContent),
      hasUnpublishedChanges: false,
      lastDraftSavedAt: now,
      lastPublishedAt: now,
      publishedVersionNumber: 1,
      versions: [initialVersion],
    },
    media: [
      {
        id: 'seed-butterfly',
        name: 'Ivory & Gold Butterfly',
        url: '/src/assets/images/hero_butterfly_ivory_1797331646090.jpg',
        mimeType: 'image/jpeg',
        size: 184000,
        uploadedAt: now,
      },
      {
        id: 'seed-story-1',
        name: 'Campus Courtyard',
        url: '/src/assets/images/story_college_meet_1797331650421.jpg',
        mimeType: 'image/jpeg',
        size: 242000,
        uploadedAt: now,
      },
      {
        id: 'seed-story-2',
        name: 'Library Coffee Friends',
        url: '/src/assets/images/story_coffee_friends_1797331647752.jpg',
        mimeType: 'image/jpeg',
        size: 238000,
        uploadedAt: now,
      },
      {
        id: 'seed-story-3',
        name: 'Golden Sunset Lake',
        url: '/src/assets/images/story_sunset_love_1797331648323.jpg',
        mimeType: 'image/jpeg',
        size: 256000,
        uploadedAt: now,
      },
      {
        id: 'seed-wedding',
        name: 'Temple Mandapam Muhurtham',
        url: '/src/assets/images/ceremony_wedding_mandap_1797331650651.jpg',
        mimeType: 'image/jpeg',
        size: 274000,
        uploadedAt: now,
      },
      {
        id: 'seed-reception',
        name: 'Starlit Palace Reception',
        url: '/src/assets/images/ceremony_reception_night_1797331649042.jpg',
        mimeType: 'image/jpeg',
        size: 268000,
        uploadedAt: now,
      },
    ],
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
        return parsed;
      }
    }
  } catch (err) {
    console.error('Failed to read CMS store, initializing defaults:', err);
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
const supabaseConfigManager = new SupabaseConfigManager(DATA_DIR, SESSION_SECRET);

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
    safe.couple.heroButterflyImage = DEFAULT_WEDDING_CONTENT.couple.heroButterflyImage;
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

function requireAdminAuth(req: AdminRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const verified = verifySessionToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.adminEmail = verified.email;
  next();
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
    res.json({
      content: store.cms.published,
      versionNumber: store.cms.publishedVersionNumber,
      lastPublishedAt: store.cms.lastPublishedAt,
    });
  });

  app.get('/api/public/runtime-config', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json(supabaseConfigManager.getPublicRuntimeConfig());
  });

  // =========================================================================
  // ADMIN AUTHENTICATION ROUTES
  // =========================================================================
  app.get('/api/admin/auth/status', (_req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim());
    const needsSetup = !envConfigured && !store.admin;
    res.json({
      needsSetup,
      configuredViaEnv: envConfigured,
      adminEmailHint: envConfigured
        ? process.env.ADMIN_EMAIL || 'admin@wedding.local'
        : store.admin?.email || null,
    });
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    const envConfigured = Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.trim());
    if (envConfigured || store.admin) {
      res.status(403).json({ error: 'Administrator account is already configured.' });
      return;
    }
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

    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    const envEmail = (process.env.ADMIN_EMAIL?.trim() || 'admin@wedding.local').toLowerCase();

    if (envPassword) {
      const providedBuf = Buffer.from(password, 'utf8');
      const expectedBuf = Buffer.from(envPassword, 'utf8');
      const passwordMatch =
        providedBuf.length === expectedBuf.length &&
        crypto.timingSafeEqual(providedBuf, expectedBuf);
      if (email === envEmail && passwordMatch) {
        const token = signSessionToken(email);
        res.json({ token, email });
        return;
      }
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (!store.admin) {
      res.status(400).json({ error: 'Admin account not configured yet. Please complete first-run setup.' });
      return;
    }

    if (
      email !== store.admin.email ||
      !verifyPassword(password, store.admin.salt, store.admin.passwordHash)
    ) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken(store.admin.email);
    res.json({ token, email: store.admin.email });
  });

  app.post('/api/admin/auth/change-credentials', requireAdminAuth, (req: AdminRequest, res) => {
    const envPassword = process.env.ADMIN_PASSWORD?.trim();
    if (envPassword) {
      res.status(400).json({
        error:
          'Admin credentials are managed via ADMIN_EMAIL / ADMIN_PASSWORD environment variables. Update them in your hosting environment settings.',
      });
      return;
    }

    if (!store.admin) {
      res.status(400).json({ error: 'Admin account is not initialized.' });
      return;
    }

    const currentPassword =
      typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newEmail =
      typeof req.body?.newEmail === 'string'
        ? req.body.newEmail.trim().toLowerCase()
        : store.admin.email;
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!verifyPassword(currentPassword, store.admin.salt, store.admin.passwordHash)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }

    if (!newEmail || !newEmail.includes('@') || newEmail.length > 120) {
      res.status(400).json({ error: 'Please enter a valid administrator email.' });
      return;
    }

    if (newPassword && (newPassword.length < 6 || newPassword.length > 128)) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }

    const nextSalt = newPassword ? crypto.randomBytes(16).toString('hex') : store.admin.salt;
    const nextHash = newPassword ? hashPassword(newPassword, nextSalt) : store.admin.passwordHash;

    store.admin = {
      ...store.admin,
      email: newEmail,
      salt: nextSalt,
      passwordHash: nextHash,
    };
    saveStore(store);

    const token = signSessionToken(newEmail);
    res.json({ token, email: newEmail });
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
    if (!target) {
      res.status(404).json({ error: 'Media item not found.' });
      return;
    }
    // Only delete physical file if strictly confined inside UPLOADS_DIR
    if (target.url.startsWith('/uploads/')) {
      const fileName = path.basename(target.url);
      const resolved = path.resolve(UPLOADS_DIR, fileName);
      if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
        try {
          fs.unlinkSync(resolved);
        } catch (unlinkErr) {
          console.error('Failed to remove uploaded file:', unlinkErr);
        }
      }
    }
    store.media = store.media.filter((m) => m.id !== id);
    saveStore(store);
    res.json({ media: store.media });
  });

  // =========================================================================
  // PROTECTED ADMIN SUPABASE CONFIGURATION ROUTES
  // =========================================================================
  app.get('/api/admin/supabase/config', requireAdminAuth, (_req: AdminRequest, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ config: supabaseConfigManager.getAdminSummary() });
  });

  app.post('/api/admin/supabase/test', requireAdminAuth, async (req: AdminRequest, res) => {
    const useExisting = Boolean(req.body?.useExisting);
    let projectUrl = typeof req.body?.projectUrl === 'string' ? req.body.projectUrl : '';
    let publishableKey =
      typeof req.body?.publishableKey === 'string' ? req.body.publishableKey : '';

    if (useExisting) {
      const current = supabaseConfigManager.getActiveCredentials();
      if (current.source === 'none') {
        res.json({
          result: {
            ok: false,
            status: 'Configuration Missing',
            databaseStatus: 'Not Configured',
            storageStatus: 'Not Configured',
            message: 'No active Supabase project is configured yet.',
            testedAt: new Date().toISOString(),
            latencyMs: 0,
            tables: [],
          },
          config: supabaseConfigManager.getAdminSummary(),
        });
        return;
      }
      projectUrl = current.projectUrl;
      publishableKey = current.publishableKey;
    }

    const result = await supabaseConfigManager.testConnection(
      projectUrl,
      publishableKey,
      useExisting,
    );
    res.json({
      result,
      config: supabaseConfigManager.getAdminSummary(),
    });
  });

  app.put('/api/admin/supabase/config', requireAdminAuth, (req: AdminRequest, res) => {
    const projectName = typeof req.body?.projectName === 'string' ? req.body.projectName : '';
    const projectUrl = typeof req.body?.projectUrl === 'string' ? req.body.projectUrl : '';
    const publishableKey =
      typeof req.body?.publishableKey === 'string' ? req.body.publishableKey : '';
    const description = typeof req.body?.description === 'string' ? req.body.description : '';
    const verificationToken =
      typeof req.body?.verificationToken === 'string' ? req.body.verificationToken : '';

    const saved = supabaseConfigManager.saveVerifiedConfig({
      projectName,
      projectUrl,
      publishableKey,
      description,
      verificationToken,
      adminEmail: req.adminEmail || 'Admin',
    });

    if (!saved.ok) {
      res.status(400).json({ error: saved.error });
      return;
    }

    res.json({
      config: saved.summary,
      publicRuntimeConfig: supabaseConfigManager.getPublicRuntimeConfig(),
    });
  });

  app.post('/api/admin/supabase/restore', requireAdminAuth, (req: AdminRequest, res) => {
    const restored = supabaseConfigManager.restorePreviousConfig(req.adminEmail || 'Admin');
    if (!restored.ok) {
      res.status(400).json({ error: restored.error });
      return;
    }
    res.json({
      config: restored.summary,
      publicRuntimeConfig: supabaseConfigManager.getPublicRuntimeConfig(),
    });
  });

  app.delete('/api/admin/supabase/config', requireAdminAuth, (_req: AdminRequest, res) => {
    const summary = supabaseConfigManager.clearRuntimeConfig();
    res.json({
      config: summary,
      publicRuntimeConfig: supabaseConfigManager.getPublicRuntimeConfig(),
    });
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
