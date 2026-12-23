import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';
import { validatePasswordPolicy } from '../auth/password.js';

// Load .env file from project root and current working directory
if (process.env.NODE_ENV !== 'test') {
  dotenv.config();
  dotenv.config({ path: path.resolve(process.cwd(), '../.env') });
  dotenv.config({ path: path.resolve(process.cwd(), '.env') });
}

export const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  HOST: z.string().default('0.0.0.0'),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  // PostgreSQL + pgvector
  DATABASE_URL: z.string().url().default('postgresql://resumatch_user:resumatch_password@localhost:5432/resumatch?schema=public'),
  DB_CONNECTION_LIMIT: z.coerce.number().int().positive().default(20),
  DB_POOL_TIMEOUT: z.coerce.number().int().positive().default(10),
  DB_STATEMENT_TIMEOUT_MS: z.coerce.number().int().positive().default(10000),

  // Redis & BullMQ
  REDIS_HOST: z.string().default('localhost'),
  REDIS_PORT: z.coerce.number().int().positive().default(6379),
  REDIS_PASSWORD: z.string().optional().default(''),
  REDIS_URL: z.string().optional(),

  // MinIO S3 (Legacy compatibility)
  MINIO_ENDPOINT: z.string().default('localhost'),
  MINIO_PORT: z.coerce.number().int().positive().default(9000),
  MINIO_USE_SSL: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') return val.toLowerCase() === 'true';
      return false;
    })
    .default(false),
  MINIO_ACCESS_KEY: z.string().default('minioadmin'),
  MINIO_SECRET_KEY: z.string().default('minioadmin'),
  MINIO_BUCKET_NAME: z.string().default('resumes'),

  // S3-Compatible Object Storage (Phase 2A)
  S3_ENDPOINT: z.string().url().default('http://localhost:9000'),
  S3_PUBLIC_ENDPOINT: z.string().url().default('http://localhost:9000'),
  S3_REGION: z.string().default('us-east-1'),
  S3_BUCKET: z.string().default('resumes'),
  S3_ACCESS_KEY: z.string().default('minioadmin'),
  S3_SECRET_KEY: z.string().default('minioadmin'),
  S3_FORCE_PATH_STYLE: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') return val.toLowerCase() === 'true';
      return true;
    })
    .default(true),
  MAX_UPLOAD_BYTES: z.coerce.number().int().positive().default(5242880),
  PRESIGN_PUT_TTL_SECONDS: z.coerce.number().int().positive().default(300),
  PRESIGN_GET_TTL_SECONDS: z.coerce.number().int().positive().default(300),

  // Auth (Phase 5)
  JWT_SECRET: z
    .string({ error: (issue) => (issue.input === undefined ? 'JWT_SECRET is required and must be at least 32 characters' : undefined) })
    .min(32, 'JWT_SECRET must be at least 32 characters')
    .refine(
      (val) => {
        const lower = val.toLowerCase();
        return !lower.includes('local-dev') && !lower.includes('change');
      },
      {
        message: 'JWT_SECRET must not contain "local-dev" or "change"',
      }
    ),
  COOKIE_SECURE: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') return val.toLowerCase() === 'true';
      return false;
    })
    .default(false),
  TRUST_PROXY: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') return val.toLowerCase() === 'true';
      return false;
    })
    .default(false),
  // How many proxies sit in front of this server (e.g. 1 on Render, 2 if the
  // Next.js rewrite proxy is also in the path). When set together with
  // TRUST_PROXY=true, only that many X-Forwarded-For hops are trusted, so a
  // client cannot pick its own IP by sending a fake first entry. When unset,
  // every hop is trusted (the old behaviour).
  TRUST_PROXY_HOPS: z.coerce.number().int().min(1).max(10).optional(),
  CORS_ORIGIN: z.string().default('http://localhost:3000,http://127.0.0.1:3000'),

  // The one admin account, made or updated when the server starts. Leave both empty for no admin.
  ADMIN_USERNAME: z.string().optional().transform((v) => v?.trim() || undefined),
  ADMIN_PASSWORD: z.string().optional().transform((v) => v || undefined),

  // Per-user resume upload cap
  RESUME_CAP_PER_USER: z.coerce.number().int().positive().default(50),

  // Python ML Service
  ML_SERVICE_URL: z.string().url().default('http://localhost:8000'),
  // Upper bound on a synchronous call to the ML service (rewriter, improvements,
  // listing scores). The ML side gives up on the AI after 45 s by default.
  ML_REQUEST_TIMEOUT_MS: z.coerce.number().int().positive().default(60000),
  INTERNAL_API_TOKEN: z
    .string({ error: (issue) => (issue.input === undefined ? 'INTERNAL_API_TOKEN is required and must be at least 32 characters' : undefined) })
    .min(32, 'INTERNAL_API_TOKEN must be at least 32 characters')
    .refine((val) => !val.toLowerCase().includes('change_me'), {
      message: 'INTERNAL_API_TOKEN cannot contain CHANGE_ME placeholder',
    }),
  EMBEDDING_DIMENSION: z.coerce.number().int().positive().default(384),

  // Usage & Metering (Phase 6)
  USAGE_DEFAULT_PLAN: z.string().default('unlimited'),

  // Job Suggestions & Scraping (Phase 7)
  FIRECRAWL_API_KEY: z.string().optional(),
  JOB_SOURCE_ALLOWLIST: z.string().default('boards.greenhouse.io,jobs.lever.co,jobs.ashbyhq.com'),
  JOB_SOURCE_MAX_QUERIES: z.coerce.number().int().positive().default(1),

  // Load Testing (Phase 10B): scales every per-route rate limit. Must stay 1 in production
  // unless LOADTEST_ALLOW is explicitly set (see loadEnv guard below).
  RATE_LIMIT_MULTIPLIER: z.coerce.number().int().min(1).max(1000).default(1),
  LOADTEST_ALLOW: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') return val.toLowerCase() === 'true';
      return false;
    })
    .default(false),

  // Production Boot Guard Controls (Phase 9 - C5)
  ALLOW_DEV_DEFAULTS: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') return val.toLowerCase() === 'true';
      return false;
    })
    .default(false),
  ENFORCE_PRODUCTION_BOOT_GUARD: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((val) => {
      if (typeof val === 'boolean') return val;
      if (typeof val === 'string') return val.toLowerCase() === 'true';
      return false;
    })
    .default(false),
});

export type Env = z.infer<typeof EnvSchema>;

export function validateProductionBootGuard(
  envData: Env,
  options?: { enforceStrict?: boolean }
): { valid: boolean; errors: string[] } {
  const shouldEnforce =
    options?.enforceStrict ||
    envData.ENFORCE_PRODUCTION_BOOT_GUARD ||
    (envData.NODE_ENV === 'production' && !envData.ALLOW_DEV_DEFAULTS);

  if (!shouldEnforce) {
    return { valid: true, errors: [] };
  }

  const errors: string[] = [];

  if (envData.DATABASE_URL.includes('resumatch_password')) {
    errors.push('DATABASE_URL contains default password "resumatch_password"');
  }

  if (envData.S3_ACCESS_KEY === 'minioadmin' || envData.S3_SECRET_KEY === 'minioadmin') {
    errors.push('S3 credentials use default "minioadmin"');
  }

  if (envData.MINIO_ACCESS_KEY === 'minioadmin' || envData.MINIO_SECRET_KEY === 'minioadmin') {
    errors.push('MINIO credentials use default "minioadmin"');
  }

  if (
    !envData.INTERNAL_API_TOKEN ||
    envData.INTERNAL_API_TOKEN.length < 32 ||
    envData.INTERNAL_API_TOKEN.toLowerCase().includes('change_me')
  ) {
    errors.push('INTERNAL_API_TOKEN is weak, placeholder, or < 32 characters');
  }

  if (
    !envData.JWT_SECRET ||
    envData.JWT_SECRET.length < 32 ||
    envData.JWT_SECRET.toLowerCase().includes('local-dev')
  ) {
    errors.push('JWT_SECRET is weak, placeholder, or < 32 characters');
  }

  // The admin can see every user's details, so a public host needs a password that cannot be guessed
  if (envData.ADMIN_USERNAME && envData.ADMIN_PASSWORD) {
    const check = validatePasswordPolicy(envData.ADMIN_PASSWORD, envData.ADMIN_USERNAME);
    if (!check.valid) errors.push(`ADMIN_PASSWORD is too weak: ${check.error}`);
  }

  // Browser-facing settings that must be real and secure on a public host
  if (!envData.COOKIE_SECURE) {
    errors.push('COOKIE_SECURE must be true (session cookies must be HTTPS-only)');
  }
  if (!envData.TRUST_PROXY) {
    errors.push('TRUST_PROXY must be true behind the hosting proxy (otherwise rate limits see one IP)');
  }
  const corsOrigins = envData.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean);
  if (corsOrigins.length === 0 || corsOrigins.some((o) => !o.startsWith('https://'))) {
    errors.push('CORS_ORIGIN must list only https:// origins');
  }
  if (!envData.S3_PUBLIC_ENDPOINT.startsWith('https://')) {
    errors.push('S3_PUBLIC_ENDPOINT must be an https:// address (browsers upload to it directly)');
  }

  if (errors.length > 0) {
    throw new Error(`Production boot guard failed:\n- ${errors.join('\n- ')}`);
  }

  return { valid: true, errors: [] };
}

export function loadEnv(overrideEnv?: Record<string, string | undefined>): Env {
  const result = EnvSchema.safeParse(overrideEnv ?? process.env);
  if (!result.success) {
    const formattedErrors = result.error.format();
    console.error('❌ Environment validation failed:', JSON.stringify(formattedErrors, null, 2));
    throw new Error('Environment configuration error');
  }

  const envData = result.data;

  // Refuse if test environment points to development database (port 5433 or dev DB "resumatch")
  if (envData.NODE_ENV === 'test') {
    const url = envData.DATABASE_URL.toLowerCase();
    if (url.includes(':5433') || (url.includes('/resumatch') && !url.includes('resumatch_ci') && !url.includes('test'))) {
      throw new Error('Refusing to run tests against development database (port 5433 or dev DB "resumatch"). Tests must use isolated CI database.');
    }
  }

  // Refuse relaxed rate limits in production unless a load test explicitly opts in
  if (envData.NODE_ENV === 'production' && envData.RATE_LIMIT_MULTIPLIER !== 1 && !envData.LOADTEST_ALLOW) {
    throw new Error(
      'Refusing to boot: RATE_LIMIT_MULTIPLIER != 1 in production requires LOADTEST_ALLOW=true (load-test environments only).'
    );
  }

  // Runs when explicitly requested and also by default in production (it returns at once
  // otherwise). Set ALLOW_DEV_DEFAULTS=true only for a local production-mode stack.
  validateProductionBootGuard(envData);

  return envData;
}

export const env: Env = loadEnv();

/** Per-route rate-limit ceiling, scaled by RATE_LIMIT_MULTIPLIER (1 outside load tests). */
export function scaledRateLimit(max: number, multiplier: number = env.RATE_LIMIT_MULTIPLIER): number {
  return max * multiplier;
}
