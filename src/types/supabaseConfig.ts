export type SupabaseConnectionStatus =
  | 'Connected'
  | 'Connection Failed'
  | 'Configuration Missing'
  | 'Authentication Error'
  | 'Database Access Error';

export type SupabaseSubStatus =
  | 'Healthy'
  | 'Missing Tables'
  | 'Access Restricted'
  | 'Unreachable'
  | 'Not Configured';

export interface TableCheckResult {
  table: string;
  accessible: boolean;
  detail: string;
}

export interface SupabaseTestResult {
  ok: boolean;
  status: SupabaseConnectionStatus;
  databaseStatus: SupabaseSubStatus;
  storageStatus: SupabaseSubStatus;
  message: string;
  testedAt: string;
  latencyMs: number;
  tables: TableCheckResult[];
  /** Server-signed proof that this exact URL + key passed connection testing */
  verificationToken?: string;
}

export interface SupabaseConfigSummary {
  configured: boolean;
  source: 'runtime' | 'env' | 'none';
  projectName: string;
  projectUrl: string;
  /** Masked display preview of the publishable key (never a private/service_role key) */
  maskedKey: string;
  /** Public publishable/anon key for browser client initialization */
  publishableKey: string;
  description: string;
  connectionStatus: SupabaseConnectionStatus;
  databaseStatus: SupabaseSubStatus;
  storageStatus: SupabaseSubStatus;
  lastTestedAt: string | null;
  lastUpdatedAt: string | null;
  updatedBy: string | null;
  hasPreviousConfig: boolean;
  previousConfigPreview: {
    projectName: string;
    projectUrl: string;
    updatedAt: string;
  } | null;
  encryptionPersistedViaEnv: boolean;
}

export interface PublicSupabaseRuntimeConfig {
  configured: boolean;
  source: 'runtime' | 'env' | 'none';
  projectName: string;
  projectUrl: string;
  publishableKey: string;
  connectionStatus: SupabaseConnectionStatus;
  lastTestedAt: string | null;
  lastUpdatedAt: string | null;
}
