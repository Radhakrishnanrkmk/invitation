import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { PublicSupabaseRuntimeConfig } from '../types/supabaseConfig.ts';
import {
  validateSupabasePublishableKey,
  validateSupabaseUrl,
} from '../utils/supabaseValidation.ts';

const envUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const envKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

function buildClientIfValid(url: string, key: string): SupabaseClient | null {
  const urlCheck = validateSupabaseUrl(url);
  const keyCheck = validateSupabasePublishableKey(key);
  if (!urlCheck.valid || !urlCheck.normalizedUrl || !keyCheck.valid) {
    return null;
  }
  return createClient(urlCheck.normalizedUrl, key.trim(), {
    auth: {
      persistSession: false,
      autoRefreshToken: true,
    },
  });
}

let activeClient: SupabaseClient | null = buildClientIfValid(envUrl, envKey);
let activeRuntimeConfig: PublicSupabaseRuntimeConfig = activeClient
  ? {
      configured: true,
      source: 'env',
      projectName: 'Environment Configured Project',
      projectUrl: validateSupabaseUrl(envUrl).normalizedUrl || '',
      publishableKey: envKey,
      connectionStatus: 'Connected',
      lastTestedAt: null,
      lastUpdatedAt: null,
    }
  : {
      configured: false,
      source: 'none',
      projectName: '',
      projectUrl: '',
      publishableKey: '',
      connectionStatus: 'Configuration Missing',
      lastTestedAt: null,
      lastUpdatedAt: null,
    };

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
      activeClient = nextClient;
      supabase = nextClient;
      isSupabaseConfigured = true;
      activeRuntimeConfig = config;
      notifyListeners();
      return;
    }
  }

  // Fallback to build-time env vars if present, otherwise built-in CMS mode
  const fallbackClient = buildClientIfValid(envUrl, envKey);
  activeClient = fallbackClient;
  supabase = fallbackClient;
  isSupabaseConfigured = Boolean(fallbackClient);
  activeRuntimeConfig = fallbackClient
    ? {
        configured: true,
        source: 'env',
        projectName: 'Environment Configured Project',
        projectUrl: validateSupabaseUrl(envUrl).normalizedUrl || '',
        publishableKey: envKey,
        connectionStatus: 'Connected',
        lastTestedAt: null,
        lastUpdatedAt: null,
      }
    : {
        configured: false,
        source: 'none',
        projectName: '',
        projectUrl: '',
        publishableKey: '',
        connectionStatus: 'Configuration Missing',
        lastTestedAt: null,
        lastUpdatedAt: null,
      };
  notifyListeners();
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
        applyRuntimeSupabaseConfig(data);
        return activeRuntimeConfig;
      }
    } catch {
      // Server runtime-config route unavailable (e.g. static Vercel hosting) — keep env fallback
    }
    return activeRuntimeConfig;
  })();
  return initializedPromise;
}

export function subscribeSupabaseConfigChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
