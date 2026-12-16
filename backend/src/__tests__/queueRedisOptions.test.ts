import { describe, it, expect } from 'vitest';
import { buildQueueRedisOptions } from '../queues/bullmq.js';

const base = { REDIS_HOST: 'localhost', REDIS_PORT: 6379, REDIS_PASSWORD: '' };

describe('buildQueueRedisOptions', () => {
  it('uses host/port/password when REDIS_URL is not set', () => {
    expect(buildQueueRedisOptions({ ...base, REDIS_HOST: 'redis', REDIS_PASSWORD: 'pw' })).toEqual({
      host: 'redis',
      port: 6379,
      password: 'pw',
    });
  });

  it('prefers REDIS_URL, like the shared client and the ML worker', () => {
    expect(buildQueueRedisOptions({ ...base, REDIS_URL: 'redis://redis-host:6380' })).toEqual({
      host: 'redis-host',
      port: 6380,
    });
  });

  it('reads user, password and db, and turns on TLS for rediss://', () => {
    expect(
      buildQueueRedisOptions({ ...base, REDIS_URL: 'rediss://default:p%40ss@cache.example.com:6390/2' }),
    ).toEqual({
      host: 'cache.example.com',
      port: 6390,
      username: 'default',
      password: 'p@ss',
      db: 2,
      tls: {},
    });
  });

  it('defaults the port to 6379', () => {
    expect(buildQueueRedisOptions({ ...base, REDIS_URL: 'redis://cache' }).port).toBe(6379);
  });
});
