/**
 * With TRUST_PROXY=true alone, Fastify trusts every X-Forwarded-For hop, so a
 * client that sends "X-Forwarded-For: <any ip>" picks its own rate-limit key.
 * TRUST_PROXY_HOPS limits trust to the proxies actually in front of the server.
 */
import { describe, it, expect, afterEach } from 'vitest';
import Fastify from 'fastify';
import { env } from '../config/env.js';
import { getClientIp } from '../auth/rateLimiter.js';
import { resolveTrustProxy } from '../server.js';

const mutableEnv = env as unknown as { TRUST_PROXY: boolean; TRUST_PROXY_HOPS?: number };
const original = { trust: env.TRUST_PROXY, hops: env.TRUST_PROXY_HOPS };

afterEach(() => {
  mutableEnv.TRUST_PROXY = original.trust;
  mutableEnv.TRUST_PROXY_HOPS = original.hops;
});

async function ipSeenBy(trustProxy: ReturnType<typeof resolveTrustProxy>, xff: string): Promise<string> {
  const app = Fastify({ trustProxy });
  app.get('/ip', async (request) => ({ ip: getClientIp(request) }));
  await app.ready();
  try {
    const res = await app.inject({ method: 'GET', url: '/ip', headers: { 'x-forwarded-for': xff } });
    return JSON.parse(res.body).ip as string;
  } finally {
    await app.close();
  }
}

describe('TRUST_PROXY_HOPS', () => {
  it('maps the settings to the Fastify trustProxy option', () => {
    expect(resolveTrustProxy(false, 1)).toBe(false);
    expect(resolveTrustProxy(true, undefined)).toBe(true);
    const one = resolveTrustProxy(true, 1) as (a: string, i: number) => boolean;
    expect([one('x', 0), one('x', 1)]).toEqual([true, false]);
    const two = resolveTrustProxy(true, 2) as (a: string, i: number) => boolean;
    expect([two('x', 0), two('x', 1), two('x', 2)]).toEqual([true, true, false]);
  });

  it('with one trusted hop, a spoofed first X-Forwarded-For entry is ignored', async () => {
    mutableEnv.TRUST_PROXY = true;
    mutableEnv.TRUST_PROXY_HOPS = 1;
    // The client wrote 198.51.100.99; the hosting proxy appended the real address.
    const ip = await ipSeenBy(resolveTrustProxy(true, 1), '198.51.100.99, 203.0.113.7');
    expect(ip).toBe('203.0.113.7');
  });

  it('with two trusted hops, the entry two hops back is used', async () => {
    mutableEnv.TRUST_PROXY = true;
    mutableEnv.TRUST_PROXY_HOPS = 2;
    const ip = await ipSeenBy(resolveTrustProxy(true, 2), '198.51.100.99, 203.0.113.7, 10.0.0.5');
    expect(ip).toBe('203.0.113.7');
  });

  it('without a hop count, the old behaviour stays (first entry)', async () => {
    mutableEnv.TRUST_PROXY = true;
    mutableEnv.TRUST_PROXY_HOPS = undefined;
    const ip = await ipSeenBy(resolveTrustProxy(true, undefined), '198.51.100.99, 203.0.113.7');
    expect(ip).toBe('198.51.100.99');
  });
});
