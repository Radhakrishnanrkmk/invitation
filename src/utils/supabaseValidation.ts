export interface ValidationResult {
  valid: boolean;
  error?: string;
  normalizedUrl?: string;
  keyKind?: 'publishable' | 'anon_jwt';
}

const IPV4_LITERAL_RE = /^\d{1,3}(\.\d{1,3}){3}$/;

export function normalizeProjectUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export function validateSupabaseUrl(raw: string): ValidationResult {
  const cleaned = normalizeProjectUrl(raw);
  if (!cleaned) {
    return { valid: false, error: 'Supabase Project URL is required.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    return {
      valid: false,
      error: 'Enter a valid HTTPS URL (for example: https://your-project.supabase.co).',
    };
  }
  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      error: 'Supabase Project URL must use HTTPS.',
    };
  }
  if (parsed.username || parsed.password) {
    return {
      valid: false,
      error: 'Project URL must not contain embedded credentials.',
    };
  }
  if (parsed.port && parsed.port !== '443') {
    return {
      valid: false,
      error: 'Project URL must use the standard HTTPS port (443).',
    };
  }
  if (parsed.pathname && parsed.pathname !== '/') {
    return {
      valid: false,
      error: 'Enter only the base Supabase Project URL without extra path segments.',
    };
  }
  if (parsed.search || parsed.hash) {
    return {
      valid: false,
      error: 'Project URL must not contain query parameters or hash fragments.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    !host ||
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    IPV4_LITERAL_RE.test(host) ||
    host.includes(':')
  ) {
    return {
      valid: false,
      error: 'Localhost, internal hostnames, and raw IP addresses are not permitted.',
    };
  }
  if (!host.includes('.')) {
    return {
      valid: false,
      error: 'Enter a complete Supabase project domain (for example: https://xyz.supabase.co).',
    };
  }

  return {
    valid: true,
    normalizedUrl: `${parsed.protocol}//${host}`,
  };
}

function decodeBase64UrlToString(segment: string): string | null {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const padLen = (4 - (padded.length % 4)) % 4;
    const base64 = padded + '='.repeat(padLen);
    if (typeof atob === 'function') {
      return atob(base64);
    }
    if (typeof Buffer !== 'undefined') {
      return Buffer.from(base64, 'base64').toString('utf8');
    }
    return null;
  } catch {
    return null;
  }
}

export function validateSupabasePublishableKey(raw: string): ValidationResult {
  const key = raw.trim();
  if (!key) {
    return {
      valid: false,
      error: 'Supabase Publishable Key (or legacy anon key) is required.',
    };
  }
  if (/\s/.test(key)) {
    return {
      valid: false,
      error: 'API key must not contain spaces or line breaks.',
    };
  }
  // Explicitly reject Supabase secret keys
  if (key.startsWith('sb_secret_') || key.startsWith('sbp_')) {
    return {
      valid: false,
      error:
        'Secret or management keys are never allowed here. Enter only your public Publishable Key (sb_publishable_...) or legacy anon key.',
    };
  }

  // Modern Supabase Publishable Key format
  if (key.startsWith('sb_publishable_')) {
    if (key.length < 28) {
      return {
        valid: false,
        error: 'Publishable key appears incomplete. Copy the full sb_publishable_ key from Supabase.',
      };
    }
    return { valid: true, keyKind: 'publishable' };
  }

  // Legacy Supabase JWT anon key format
  const parts = key.split('.');
  if (parts.length === 3 && key.startsWith('eyJ')) {
    const payloadStr = decodeBase64UrlToString(parts[1]);
    if (!payloadStr) {
      return {
        valid: false,
        error: 'The provided JWT key could not be validated. Check that you copied the full key.',
      };
    }
    try {
      const payload = JSON.parse(payloadStr) as { role?: string; iss?: string };
      if (payload.role && payload.role.toLowerCase() === 'service_role') {
        return {
          valid: false,
          error:
            'Supabase service_role keys are strictly prohibited in browser configurations. Use the public Publishable Key or anon key instead.',
        };
      }
      if (payload.role && payload.role.toLowerCase() !== 'anon') {
        return {
          valid: false,
          error: `Unsupported JWT role "${payload.role}". Only the public "anon" key is permitted.`,
        };
      }
      return { valid: true, keyKind: 'anon_jwt' };
    } catch {
      return {
        valid: false,
        error: 'Malformed JWT key payload. Verify your Supabase anon key.',
      };
    }
  }

  return {
    valid: false,
    error:
      'Invalid key format. Use a Supabase Publishable Key (sb_publishable_...) or legacy anon JWT key (eyJ...).',
  };
}

export function maskPublishableKey(key: string): string {
  const clean = key.trim();
  if (!clean) return '';
  if (clean.length <= 14) return '••••••••';
  return `${clean.slice(0, 12)}••••••••${clean.slice(-6)}`;
}
