import { Queue } from 'bullmq';
import { env } from '../config/env.js';

export interface QueueRedisOptions {
  host: string;
  port: number;
  username?: string;
  password?: string;
  db?: number;
  tls?: Record<string, never>;
}

/**
 * Connection settings for every BullMQ queue. REDIS_URL wins when set, as it already
 * does for the shared ioredis client and the ML worker, so a hosted Redis given only
 * as a URL (including rediss:// with TLS) is used by the queues too instead of
 * localhost. Otherwise REDIS_HOST / REDIS_PORT / REDIS_PASSWORD are used.
 */
export function buildQueueRedisOptions(source: {
  REDIS_URL?: string;
  REDIS_HOST: string;
  REDIS_PORT: number;
  REDIS_PASSWORD?: string;
}): QueueRedisOptions {
  if (source.REDIS_URL) {
    const url = new URL(source.REDIS_URL);
    const options: QueueRedisOptions = {
      host: url.hostname,
      port: url.port ? Number(url.port) : 6379,
    };
    if (url.username) options.username = decodeURIComponent(url.username);
    if (url.password) options.password = decodeURIComponent(url.password);
    const db = url.pathname.replace(/^\//, '');
    if (db !== '' && /^\d+$/.test(db)) options.db = Number(db);
    if (url.protocol === 'rediss:') options.tls = {};
    return options;
  }
  return {
    host: source.REDIS_HOST,
    port: source.REDIS_PORT,
    password: source.REDIS_PASSWORD || undefined,
  };
}

export const redisConnectionOptions = buildQueueRedisOptions(env);

export interface ResumeParsingJobPayload {
  type: 'PARSE_DOCUMENT';
  resumeId: string;
  userId?: string;
  bucket: string;
  storageKey: string;
  mimeType: string;
  sha256?: string;
  s3Key?: string; // Optional backwards-compatible alias
}

export interface EmbeddingJobPayload {
  type?: 'EMBED_DOCUMENT';
  entityType?: 'RESUME' | 'JOB';
  entityId?: string;
  resumeId?: string;
  jobId?: string;
  chunks?: Array<{ id: string; text: string }>;
}

export interface MatchScoringJobPayload {
  resumeId: string;
  jobId: string;
  userId?: string;
}

export interface AnalysisJobPayload {
  resumeId: string;
  jobId: string;
}

export const resumeParsingQueue = new Queue<ResumeParsingJobPayload>('resume-parsing-queue', {
  connection: redisConnectionOptions,
  prefix: 'bull',
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

export const embeddingQueue = new Queue<EmbeddingJobPayload>('embedding-queue', {
  connection: redisConnectionOptions,
  prefix: 'bull',
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

export const matchScoringQueue = new Queue<MatchScoringJobPayload>('match-scoring-queue', {
  connection: redisConnectionOptions,
  prefix: 'bull',
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});

export const analysisQueue = new Queue<AnalysisJobPayload>('analysis-queue', {
  connection: redisConnectionOptions,
  prefix: 'bull',
  defaultJobOptions: {
    attempts: 3,
    backoff: {
      type: 'exponential',
      delay: 1000,
    },
    removeOnComplete: 100,
    removeOnFail: 500,
  },
});
