import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { PublicSupabaseRuntimeConfig } from '../types/supabaseConfig.ts';
import {
  validateSupabasePublishableKey,
  validateSupabaseUrl,
} from '../utils/supabaseValidation.ts';

const PUBLIC_RUNTIME_STORAGE_KEY = 'velvet_seal_supabase_public_config';
const SUPABASE_AUTH_STORAGE_KEY = 'velvet-seal-supabase-auth';

const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

let activeClient: SupabaseClient | null = null;
let activeClientSignature = '';

function buildClientIfValid(url: string, key: string): SupabaseClient | null {
  const urlCheck = validateSupabaseUrl(url);
  const keyCheck = validateSupabasePublishableKey(key);
  if (!urlCheck.valid || !urlCheck.normalizedUrl || !keyCheck.valid) {
    return null;
  }
  const normalizedUrl = urlCheck.normalizedUrl;
  const cleanKey = key.trim();
  const signature = `${normalizedUrl}::${cleanKey}`;

  // Reuse the single persistent client instance if URL & key match
  if (activeClient && activeClientSignature === signature) {
    return activeClient;
  }

  activeClientSignature = signature;
  return createClient(normalizedUrl, cleanKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: SUPABASE_AUTH_STORAGE_KEY,
    },
  });
}

function readStoredStaticConfig(): PublicSupabaseRuntimeConfig | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(PUBLIC_RUNTIME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PublicSupabaseRuntimeConfig>;
    if (!parsed.configured || !parsed.projectUrl || !parsed.publishableKey) return null;
    const urlCheck = validateSupabaseUrl(parsed.projectUrl);
    const keyCheck = validateSupabasePublishableKey(parsed.publishableKey);
    if (!urlCheck.valid || !urlCheck.normalizedUrl || !keyCheck.valid) return null;
    return {
      configured: true,
      source: 'runtime',
      projectName: parsed.projectName || new URL(urlCheck.normalizedUrl).hostname,
      projectUrl: urlCheck.normalizedUrl,
      publishableKey: parsed.publishableKey.trim(),
      connectionStatus: parsed.connectionStatus || 'Connected',
      lastTestedAt: parsed.lastTestedAt || null,
      lastUpdatedAt: parsed.lastUpdatedAt || null,
    };
  } catch {
    return null;
  }
}

export function persistStaticSupabasePublicConfig(config: PublicSupabaseRuntimeConfig | null): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (!config || !config.configured) {
      window.localStorage.removeItem(PUBLIC_RUNTIME_STORAGE_KEY);
      return;
    }
    // Only public project URL and browser publishable/anon key are stored — never secrets
    window.localStorage.setItem(
      PUBLIC_RUNTIME_STORAGE_KEY,
      JSON.stringify({
        configured: true,
        source: 'runtime',
        projectName: config.projectName,
        projectUrl: config.projectUrl,
        publishableKey: config.publishableKey,
        connectionStatus: config.connectionStatus,
        lastTestedAt: config.lastTestedAt,
        lastUpdatedAt: config.lastUpdatedAt,
      }),
    );
  } catch {
    // Storage unavailable
  }
}

function buildInitialConfig(): PublicSupabaseRuntimeConfig {
  const storedStatic = readStoredStaticConfig();
  if (storedStatic) {
    const client = buildClientIfValid(storedStatic.projectUrl, storedStatic.publishableKey);
    if (client) {
      activeClient = client;
      return storedStatic;
    }
  }

  const envClient = buildClientIfValid(envUrl, envKey);
  if (envClient) {
    activeClient = envClient;
    return {
      configured: true,
      source: 'env',
      projectName: 'Environment Configured Project',
      projectUrl: validateSupabaseUrl(envUrl).normalizedUrl || '',
      publishableKey: envKey,
      connectionStatus: 'Connected',
      lastTestedAt: null,
      lastUpdatedAt: null,
    };
  }

  activeClient = null;
  activeClientSignature = '';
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

let activeRuntimeConfig: PublicSupabaseRuntimeConfig = buildInitialConfig();
let initializedPromise: Promise<PublicSupabaseRuntimeConfig> | null = null;
const listeners = new Set<() => void>();

// Backward-compatible live exports updated whenever runtime config changes
export let isSupabaseConfigured = Boolean(activeClient);
export let supabase: SupabaseClient | null = activeClient;

function notifyListeners(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getSupabaseClient(): SupabaseClient | null {
  return activeClient;
}

export function isSupabaseActive(): boolean {
  return Boolean(activeClient);
}

export function getActiveSupabaseRuntimeConfig(): PublicSupabaseRuntimeConfig {
  return activeRuntimeConfig;
}

export function applyRuntimeSupabaseConfig(config: PublicSupabaseRuntimeConfig): void {
  if (config.configured && config.projectUrl && config.publishableKey) {
    const nextClient = buildClientIfValid(config.projectUrl, config.publishableKey);
    if (nextClient) {
      const changed = nextClient !== activeClient;
      activeClient = nextClient;
      supabase = nextClient;
      isSupabaseConfigured = true;
      activeRuntimeConfig = config;
      if (config.source === 'runtime') {
        persistStaticSupabasePublicConfig(config);
      }
      if (changed) notifyListeners();
      return;
    }
  }

  if (!config.configured) {
    persistStaticSupabasePublicConfig(null);
  }

  // Check remaining static stored runtime config or build-time env vars
  const prevClient = activeClient;
  const fallback = buildInitialConfig();
  supabase = activeClient;
  isSupabaseConfigured = Boolean(activeClient);
  activeRuntimeConfig = fallback;
  if (prevClient !== activeClient) notifyListeners();
}

export async function initRuntimeSupabaseConfig(force = false): Promise<PublicSupabaseRuntimeConfig> {
  if (initializedPromise && !force) {
    return initializedPromise;
  }
  initializedPromise = (async () => {
    try {
      const res = await fetch('/api/public/runtime-config', { cache: 'no-store' });
      const contentType = res.headers.get('content-type') || '';
      if (res.ok && contentType.includes('application/json')) {
        const data = (await res.json()) as PublicSupabaseRuntimeConfig;
        if (data.configured) {
          applyRuntimeSupabaseConfig(data);
        }
        return activeRuntimeConfig;
      }
    } catch {
      // Server runtime-config route unavailable (e.g. static Vercel hosting) — preserve static/env config
    }
    return activeRuntimeConfig;
  })();
  return initializedPromise;
}

export function subscribeSupabaseConfigChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
