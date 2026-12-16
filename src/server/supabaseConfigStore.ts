import crypto from 'node:crypto';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import type {
  PublicSupabaseRuntimeConfig,
  SupabaseConfigSummary,
  SupabaseConnectionStatus,
  SupabaseSubStatus,
  SupabaseTestResult,
  TableCheckResult,
} from '../types/supabaseConfig.ts';
import {
  maskPublishableKey,
  validateSupabasePublishableKey,
  validateSupabaseUrl,
} from '../utils/supabaseValidation.ts';

interface StoredSupabaseRecord {
  projectName: string;
  projectUrl: string;
  publishableKey: string;
  description: string;
  connectionStatus: SupabaseConnectionStatus;
  databaseStatus: SupabaseSubStatus;
  storageStatus: SupabaseSubStatus;
  lastTestedAt: string | null;
  lastUpdatedAt: string;
  updatedBy: string;
}

interface EncryptedConfigEnvelope {
  version: 1;
  iv: string;
  authTag: string;
  ciphertext: string;
}

interface StoredConfigBundle {
  active: StoredSupabaseRecord | null;
  previous: StoredSupabaseRecord | null;
}

const TEST_TOKEN_TTL_MS = 1000 * 60 * 10; // 10 minutes

const REQUIRED_PUBLIC_TABLES = [
  'public_wedding_site',
  'wedding_events',
  'couple_story',
  'gallery_images',
  'website_sections',
] as const;

function isPrivateOrReservedIpv4(ip: string): boolean {
  const parts = ip.split('.').map((n) => Number(n));
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
    return true;
  }
  const [a, b] = parts;
  if (a === 0 || a === 10 || a === 127) return true; // 0.0.0.0/8, 10.0.0.0/8, 127.0.0.0/8
  if (a === 169 && b === 254) return true; // link-local / cloud metadata 169.254.0.0/16
  if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
  if (a === 192 && b === 168) return true; // 192.168.0.0/16
  if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT 100.64.0.0/10
  if (a === 198 && (b === 18 || b === 19)) return true; // benchmark
  if (a >= 224) return true; // multicast / reserved
  return false;
}

function isPrivateOrReservedIpv6(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized === '::1' || normalized === '::') return true;
  if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // unique local fc00::/7
  if (
    normalized.startsWith('fe8') ||
    normalized.startsWith('fe9') ||
    normalized.startsWith('fea') ||
    normalized.startsWith('feb')
  ) {
    return true; // link-local fe80::/10
  }
  if (normalized.startsWith('ff')) return true; // multicast
  if (normalized.startsWith('::ffff:')) {
    const mapped = normalized.slice('::ffff:'.length);
    if (net.isIPv4(mapped)) {
      return isPrivateOrReservedIpv4(mapped);
    }
  }
  return false;
}

function isPrivateIpAddress(ip: string): boolean {
  const kind = net.isIP(ip);
  if (kind === 4) return isPrivateOrReservedIpv4(ip);
  if (kind === 6) return isPrivateOrReservedIpv6(ip);
  return true;
}

async function assertPublicSupabaseHost(projectUrl: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = new URL(projectUrl);
  const host = parsed.hostname.toLowerCase();

  try {
    const records = await dns.lookup(host, { all: true });
    if (!records || records.length === 0) {
      return { ok: false, error: 'Could not resolve the Supabase project hostname via DNS.' };
    }
    for (const rec of records) {
      if (isPrivateIpAddress(rec.address)) {
        return {
          ok: false,
          error: 'Target hostname resolves to a private or restricted network address.',
        };
      }
    }
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: `Hostname "${host}" could not be reached. Verify your Supabase Project URL.`,
    };
  }
}

export class SupabaseConfigManager {
  private readonly filePath: string;
  private readonly encryptionKey: Buffer;
  private readonly signingSecret: string;
  private readonly encryptionPersistedViaEnv: boolean;
  private bundle: StoredConfigBundle;

  constructor(dataDir: string, signingSecret: string) {
    const resolvedDir = path.resolve(dataDir);
    const candidatePath = path.resolve(resolvedDir, 'supabase-config.enc.json');
    if (!candidatePath.startsWith(resolvedDir + path.sep)) {
      throw new Error('Invalid Supabase configuration storage path.');
    }
    this.filePath = candidatePath;
    this.signingSecret = signingSecret;

    const envKey = process.env.CONFIG_ENCRYPTION_KEY?.trim() || process.env.SESSION_SECRET?.trim();
    this.encryptionPersistedViaEnv = Boolean(envKey && envKey.length >= 16);
    const keyMaterial = this.encryptionPersistedViaEnv
      ? envKey!
      : crypto.randomBytes(32).toString('hex');
    this.encryptionKey = crypto.createHash('sha256').update(keyMaterial, 'utf8').digest();

    this.bundle = this.loadEncryptedBundle();
  }

  private encryptBundle(bundle: StoredConfigBundle): EncryptedConfigEnvelope {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.encryptionKey, iv);
    const plaintext = JSON.stringify(bundle);
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const authTag = cipher.getAuthTag();
    return {
      version: 1,
      iv: iv.toString('base64'),
      authTag: authTag.toString('base64'),
      ciphertext: ciphertext.toString('base64'),
    };
  }

  private decryptBundle(envelope: EncryptedConfigEnvelope): StoredConfigBundle | null {
    try {
      const iv = Buffer.from(envelope.iv, 'base64');
      const authTag = Buffer.from(envelope.authTag, 'base64');
      const ciphertext = Buffer.from(envelope.ciphertext, 'base64');
      const decipher = crypto.createDecipheriv('aes-256-gcm', this.encryptionKey, iv);
      decipher.setAuthTag(authTag);
      const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
      const parsed = JSON.parse(plaintext) as StoredConfigBundle;
      if (parsed && typeof parsed === 'object') {
        return {
          active: parsed.active ?? null,
          previous: parsed.previous ?? null,
        };
      }
      return null;
    } catch {
      return null;
    }
  }

  private loadEncryptedBundle(): StoredConfigBundle {
    try {
      if (fs.existsSync(this.filePath)) {
        const raw = fs.readFileSync(this.filePath, 'utf8');
        const envelope = JSON.parse(raw) as EncryptedConfigEnvelope;
        if (envelope && envelope.version === 1 && envelope.iv && envelope.authTag && envelope.ciphertext) {
          const decrypted = this.decryptBundle(envelope);
          if (decrypted) return decrypted;
        }
      }
    } catch {
      // Encrypted file could not be decrypted with current key (e.g. ephemeral key after restart)
    }
    return { active: null, previous: null };
  }

  private persistBundle(): void {
    const envelope = this.encryptBundle(this.bundle);
    const tempPath = `${this.filePath}.tmp`;
    fs.writeFileSync(tempPath, JSON.stringify(envelope, null, 2), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tempPath, this.filePath);
  }

  private getEnvFallback(): { projectUrl: string; publishableKey: string } | null {
    const url = process.env.VITE_SUPABASE_URL?.trim() || '';
    const key = process.env.VITE_SUPABASE_ANON_KEY?.trim() || '';
    const urlCheck = validateSupabaseUrl(url);
    const keyCheck = validateSupabasePublishableKey(key);
    if (urlCheck.valid && keyCheck.valid && urlCheck.normalizedUrl) {
      return { projectUrl: urlCheck.normalizedUrl, publishableKey: key };
    }
    return null;
  }

  getActiveCredentials(): { projectUrl: string; publishableKey: string; source: 'runtime' | 'env' | 'none' } {
    if (this.bundle.active) {
      return {
        projectUrl: this.bundle.active.projectUrl,
        publishableKey: this.bundle.active.publishableKey,
        source: 'runtime',
      };
    }
    const env = this.getEnvFallback();
    if (env) {
      return {
        projectUrl: env.projectUrl,
        publishableKey: env.publishableKey,
        source: 'env',
      };
    }
    return { projectUrl: '', publishableKey: '', source: 'none' };
  }

  getPublicRuntimeConfig(): PublicSupabaseRuntimeConfig {
    if (this.bundle.active) {
      return {
        configured: true,
        source: 'runtime',
        projectName: this.bundle.active.projectName,
        projectUrl: this.bundle.active.projectUrl,
        publishableKey: this.bundle.active.publishableKey,
        connectionStatus: this.bundle.active.connectionStatus,
        lastTestedAt: this.bundle.active.lastTestedAt,
        lastUpdatedAt: this.bundle.active.lastUpdatedAt,
      };
    }
    const env = this.getEnvFallback();
    if (env) {
      return {
        configured: true,
        source: 'env',
        projectName: 'Environment Configured Project',
        projectUrl: env.projectUrl,
        publishableKey: env.publishableKey,
        connectionStatus: 'Configuration Missing',
        lastTestedAt: null,
        lastUpdatedAt: null,
      };
    }
    return {
      configured: false,
      source: 'none',
      projectName: '',
      projectUrl: '',
      publishableKey: '',
      connectionStatus: 'Configuration Missing',
      lastTestedAt: null,
      lastUpdatedAt: null,
    };
  }

  getAdminSummary(): SupabaseConfigSummary {
    const previous = this.bundle.previous
      ? {
          projectName: this.bundle.previous.projectName,
          projectUrl: this.bundle.previous.projectUrl,
          updatedAt: this.bundle.previous.lastUpdatedAt,
        }
      : null;

    if (this.bundle.active) {
      return {
        configured: true,
        source: 'runtime',
        projectName: this.bundle.active.projectName,
        projectUrl: this.bundle.active.projectUrl,
        maskedKey: maskPublishableKey(this.bundle.active.publishableKey),
        publishableKey: this.bundle.active.publishableKey,
        description: this.bundle.active.description,
        connectionStatus: this.bundle.active.connectionStatus,
        databaseStatus: this.bundle.active.databaseStatus,
        storageStatus: this.bundle.active.storageStatus,
        lastTestedAt: this.bundle.active.lastTestedAt,
        lastUpdatedAt: this.bundle.active.lastUpdatedAt,
        updatedBy: this.bundle.active.updatedBy,
        hasPreviousConfig: Boolean(previous),
        previousConfigPreview: previous,
        encryptionPersistedViaEnv: this.encryptionPersistedViaEnv,
      };
    }

    const env = this.getEnvFallback();
    if (env) {
      return {
        configured: true,
        source: 'env',
        projectName: 'Render / Environment Project',
        projectUrl: env.projectUrl,
        maskedKey: maskPublishableKey(env.publishableKey),
        publishableKey: env.publishableKey,
        description: 'Loaded from VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY environment variables.',
        connectionStatus: 'Configuration Missing',
        databaseStatus: 'Not Configured',
        storageStatus: 'Not Configured',
        lastTestedAt: null,
        lastUpdatedAt: null,
        updatedBy: 'Environment Variable',
        hasPreviousConfig: Boolean(previous),
        previousConfigPreview: previous,
        encryptionPersistedViaEnv: this.encryptionPersistedViaEnv,
      };
    }

    return {
      configured: false,
      source: 'none',
      projectName: '',
      projectUrl: '',
      maskedKey: '',
      publishableKey: '',
      description: '',
      connectionStatus: 'Configuration Missing',
      databaseStatus: 'Not Configured',
      storageStatus: 'Not Configured',
      lastTestedAt: null,
      lastUpdatedAt: null,
      updatedBy: null,
      hasPreviousConfig: Boolean(previous),
      previousConfigPreview: previous,
      encryptionPersistedViaEnv: this.encryptionPersistedViaEnv,
    };
  }

  private signTestProof(projectUrl: string, publishableKey: string, databaseStatus: SupabaseSubStatus, storageStatus: SupabaseSubStatus, testedAt: string): string {
    const keyHash = crypto.createHash('sha256').update(publishableKey, 'utf8').digest('hex');
    const payload = Buffer.from(
      JSON.stringify({
        projectUrl,
        keyHash,
        databaseStatus,
        storageStatus,
        testedAt,
        exp: Date.now() + TEST_TOKEN_TTL_MS,
      }),
      'utf8',
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`sb-verify:${payload}`)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  verifyTestProof(
    token: string,
    projectUrl: string,
    publishableKey: string,
  ): { databaseStatus: SupabaseSubStatus; storageStatus: SupabaseSubStatus; testedAt: string } | null {
    if (!token || typeof token !== 'string') return null;
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const expected = crypto
      .createHmac('sha256', this.signingSecret)
      .update(`sb-verify:${payload}`)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        projectUrl?: string;
        keyHash?: string;
        databaseStatus?: SupabaseSubStatus;
        storageStatus?: SupabaseSubStatus;
        testedAt?: string;
        exp?: number;
      };
      if (!parsed.exp || parsed.exp < Date.now()) return null;
      const keyHash = crypto.createHash('sha256').update(publishableKey, 'utf8').digest('hex');
      if (parsed.projectUrl !== projectUrl || parsed.keyHash !== keyHash) return null;
      return {
        databaseStatus: parsed.databaseStatus ?? 'Healthy',
        storageStatus: parsed.storageStatus ?? 'Healthy',
        testedAt: parsed.testedAt ?? new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }

  async testConnection(
    rawUrl: string,
    rawKey: string,
    isTestingActive: boolean,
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

    // SSRF DNS check before opening any outbound connection
    const dnsGuard = await assertPublicSupabaseHost(normalizedUrl);
    if (!dnsGuard.ok) {
      return {
        ok: false,
        status: 'Connection Failed',
        databaseStatus: 'Unreachable',
        storageStatus: 'Unreachable',
        message: dnsGuard.error,
        testedAt,
        latencyMs: Date.now() - started,
        tables: [],
      };
    }

    const headers: Record<string, string> = {
      apikey: cleanKey,
      Accept: 'application/json',
    };
    if (keyCheck.keyKind === 'anon_jwt') {
      headers.Authorization = `Bearer ${cleanKey}`;
    }

    // Step 1: Verify Auth Gateway & API Key Validity
    let authStatusCode = 0;
    try {
      const authRes = await fetch(`${normalizedUrl}/auth/v1/settings`, {
        method: 'GET',
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      authStatusCode = authRes.status;
    } catch {
      return {
        ok: false,
        status: 'Connection Failed',
        databaseStatus: 'Unreachable',
        storageStatus: 'Unreachable',
        message:
          'Could not reach the Supabase project URL. Verify the URL is active and publicly accessible.',
        testedAt,
        latencyMs: Date.now() - started,
        tables: [],
      };
    }

    if (authStatusCode === 401 || authStatusCode === 403) {
      return {
        ok: false,
        status: 'Authentication Error',
        databaseStatus: 'Access Restricted',
        storageStatus: 'Access Restricted',
        message:
          'Supabase rejected the Publishable / Anon Key (401/403). Verify the key matches this project.',
        testedAt,
        latencyMs: Date.now() - started,
        tables: [],
      };
    }

    if (authStatusCode < 200 || authStatusCode >= 300) {
      return {
        ok: false,
        status: 'Connection Failed',
        databaseStatus: 'Unreachable',
        storageStatus: 'Unreachable',
        message: `Supabase gateway returned unexpected HTTP ${authStatusCode}. Verify your Project URL.`,
        testedAt,
        latencyMs: Date.now() - started,
        tables: [],
      };
    }

    // Step 2: Check PostgREST Database & Required Application Tables
    const tableChecks: TableCheckResult[] = [];
    let anyDbAuthFailure = false;
    let missingTableCount = 0;
    let reachableTableCount = 0;

    for (const tableName of REQUIRED_PUBLIC_TABLES) {
      try {
        const res = await fetch(`${normalizedUrl}/rest/v1/${tableName}?select=*&limit=1`, {
          method: 'GET',
          headers,
          redirect: 'error',
          signal: AbortSignal.timeout(8000),
        });
        if (res.status >= 200 && res.status < 300) {
          reachableTableCount += 1;
          tableChecks.push({
            table: tableName,
            accessible: true,
            detail: 'Reachable under RLS',
          });
        } else if (res.status === 404) {
          missingTableCount += 1;
          tableChecks.push({
            table: tableName,
            accessible: false,
            detail: 'Table/view not found — run supabase/schema.sql',
          });
        } else if (res.status === 401 || res.status === 403) {
          anyDbAuthFailure = true;
          tableChecks.push({
            table: tableName,
            accessible: false,
            detail: 'Access blocked by API key or RLS policy',
          });
        } else {
          tableChecks.push({
            table: tableName,
            accessible: false,
            detail: `HTTP ${res.status}`,
          });
        }
      } catch {
        tableChecks.push({
          table: tableName,
          accessible: false,
          detail: 'Request timed out or failed',
        });
      }
    }

    // Also verify protected admin table exists (expected 200 empty or 401/403 under RLS, not 404)
    try {
      const settingsRes = await fetch(`${normalizedUrl}/rest/v1/wedding_settings?select=id&limit=1`, {
        method: 'GET',
        headers,
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      if (settingsRes.status === 404) {
        missingTableCount += 1;
        tableChecks.push({
          table: 'wedding_settings',
          accessible: false,
          detail: 'Missing — run supabase/schema.sql',
        });
      } else if (settingsRes.status === 200 || settingsRes.status === 401 || settingsRes.status === 403) {
        tableChecks.push({
          table: 'wedding_settings',
          accessible: true,
          detail: 'Present & protected by RLS',
        });
      }
    } catch {
      tableChecks.push({
        table: 'wedding_settings',
        accessible: false,
        detail: 'Unreachable',
      });
    }

    // Step 3: Check Supabase Storage Connectivity
    let storageStatus: SupabaseSubStatus = 'Unreachable';
    try {
      const storageRes = await fetch(`${normalizedUrl}/storage/v1/object/list/wedding-media`, {
        method: 'POST',
        headers: {
          ...headers,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ prefix: '', limit: 1 }),
        redirect: 'error',
        signal: AbortSignal.timeout(8000),
      });
      if (storageRes.status >= 200 && storageRes.status < 300) {
        storageStatus = 'Healthy';
      } else if (storageRes.status === 400 || storageRes.status === 404) {
        // Storage API responded cleanly, bucket may not exist yet or requires public list policy
        storageStatus = 'Access Restricted';
      } else if (storageRes.status === 401 || storageRes.status === 403) {
        storageStatus = 'Access Restricted';
      } else {
        storageStatus = 'Unreachable';
      }
    } catch {
      storageStatus = 'Unreachable';
    }

    const latencyMs = Date.now() - started;

    // Evaluate final connection status truthfully
    let finalStatus: SupabaseConnectionStatus = 'Connected';
    let databaseStatus: SupabaseSubStatus = 'Healthy';
    let message = 'Connected to Supabase. Database tables and RLS policies are reachable.';

    if (anyDbAuthFailure && reachableTableCount === 0) {
      finalStatus = 'Database Access Error';
      databaseStatus = 'Access Restricted';
      message =
        'Connected to Supabase Auth, but database queries were blocked. Verify RLS policies and GRANT permissions in supabase/schema.sql.';
    } else if (missingTableCount > 0) {
      finalStatus = 'Database Access Error';
      databaseStatus = 'Missing Tables';
      message =
        'Supabase project is reachable, but required wedding CMS tables are missing. Run supabase/schema.sql in your Supabase SQL Editor, then test again.';
    } else if (reachableTableCount === 0) {
      finalStatus = 'Database Access Error';
      databaseStatus = 'Unreachable';
      message = 'PostgREST database endpoint did not return accessible wedding tables.';
    }

    const ok = finalStatus === 'Connected';

    // Update active status metadata if testing currently active saved project
    if (isTestingActive && this.bundle.active && this.bundle.active.projectUrl === normalizedUrl) {
      this.bundle.active.connectionStatus = finalStatus;
      this.bundle.active.databaseStatus = databaseStatus;
      this.bundle.active.storageStatus = storageStatus;
      if (ok) {
        this.bundle.active.lastTestedAt = testedAt;
      }
      this.persistBundle();
    }

    return {
      ok,
      status: finalStatus,
      databaseStatus,
      storageStatus,
      message,
      testedAt,
      latencyMs,
      tables: tableChecks,
      verificationToken: ok
        ? this.signTestProof(normalizedUrl, cleanKey, databaseStatus, storageStatus, testedAt)
        : undefined,
    };
  }

  saveVerifiedConfig(params: {
    projectName: string;
    projectUrl: string;
    publishableKey: string;
    description: string;
    verificationToken: string;
    adminEmail: string;
  }): { ok: true; summary: SupabaseConfigSummary } | { ok: false; error: string } {
    const urlCheck = validateSupabaseUrl(params.projectUrl);
    if (!urlCheck.valid || !urlCheck.normalizedUrl) {
      return { ok: false, error: urlCheck.error || 'Invalid Supabase Project URL.' };
    }
    const keyCheck = validateSupabasePublishableKey(params.publishableKey);
    if (!keyCheck.valid) {
      return { ok: false, error: keyCheck.error || 'Invalid Supabase Publishable Key.' };
    }

    const normalizedUrl = urlCheck.normalizedUrl;
    const cleanKey = params.publishableKey.trim();

    const proof = this.verifyTestProof(params.verificationToken, normalizedUrl, cleanKey);
    if (!proof) {
      return {
        ok: false,
        error:
          'Connection test verification is missing or expired. Click "Test Supabase Connection" before saving.',
      };
    }

    const projectName = params.projectName.trim().slice(0, 80) || new URL(normalizedUrl).hostname;
    const description = params.description.trim().slice(0, 240);
    const now = new Date().toISOString();

    // Preserve previous working configuration for rollback
    if (this.bundle.active) {
      this.bundle.previous = { ...this.bundle.active };
    }

    this.bundle.active = {
      projectName,
      projectUrl: normalizedUrl,
      publishableKey: cleanKey,
      description,
      connectionStatus: 'Connected',
      databaseStatus: proof.databaseStatus,
      storageStatus: proof.storageStatus,
      lastTestedAt: proof.testedAt,
      lastUpdatedAt: now,
      updatedBy: params.adminEmail,
    };

    this.persistBundle();
    return { ok: true, summary: this.getAdminSummary() };
  }

  restorePreviousConfig(adminEmail: string): { ok: true; summary: SupabaseConfigSummary } | { ok: false; error: string } {
    if (!this.bundle.previous) {
      return { ok: false, error: 'No previous working configuration is available to restore.' };
    }
    const prev = this.bundle.previous;
    const current = this.bundle.active;
    this.bundle.active = {
      ...prev,
      lastUpdatedAt: new Date().toISOString(),
      updatedBy: adminEmail,
    };
    this.bundle.previous = current;
    this.persistBundle();
    return { ok: true, summary: this.getAdminSummary() };
  }

  clearRuntimeConfig(): SupabaseConfigSummary {
    if (this.bundle.active) {
      this.bundle.previous = { ...this.bundle.active };
    }
    this.bundle.active = null;
    this.persistBundle();
    return this.getAdminSummary();
  }
}
