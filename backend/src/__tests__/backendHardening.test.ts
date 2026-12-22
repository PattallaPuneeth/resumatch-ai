import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';

// In-memory Redis, so the idempotency cache can be checked without a server
const { store, consume, refund } = vi.hoisted(() => ({
  store: new Map<string, string>(),
  consume: vi.fn(),
  refund: vi.fn(),
}));

vi.mock('../db/prisma.js', () => ({
  prisma: { session: { findUnique: vi.fn() }, user: { findUnique: vi.fn() } },
  checkDatabaseHealth: vi.fn().mockResolvedValue({ status: 'healthy', latencyMs: 1 }),
  configureDatabaseUrl: vi.fn((url: string) => url),
}));
vi.mock('../storage/minio.js', () => ({
  checkMinioHealth: vi.fn().mockResolvedValue({ status: 'healthy', latencyMs: 1 }),
}));
vi.mock('../queues/redis.js', () => {
  const client = {
    ping: vi.fn().mockResolvedValue('PONG'),
    get: vi.fn(async (k: string) => store.get(k) ?? null),
    set: vi.fn(async (k: string, v: string, _m?: string, _d?: number, nx?: string) => {
      if (nx === 'NX' && store.has(k)) return null;
      store.set(k, v);
      return 'OK';
    }),
    del: vi.fn(async (k: string) => (store.delete(k) ? 1 : 0)),
    publish: vi.fn().mockResolvedValue(1),
    subscribe: vi.fn().mockResolvedValue('OK'),
    unsubscribe: vi.fn().mockResolvedValue('OK'),
    on: vi.fn(),
    connect: vi.fn().mockResolvedValue(undefined),
    quit: vi.fn().mockResolvedValue('OK'),
    status: 'ready',
  };
  return {
    checkRedisHealth: vi.fn().mockResolvedValue({ status: 'healthy', latencyMs: 1 }),
    createRedisClient: vi.fn().mockReturnValue(client),
    redisClient: client,
  };
});

vi.mock('../services/usageService.js', () => ({ usageService: { consume, refund } }));

import { buildServer } from '../server.js';
import { eventDispatcher } from '../services/eventDispatcher.js';
import { withMeter, isReplyLike } from '../services/meterGuard.js';

describe('backend hardening', () => {
  let app: FastifyInstance;
  let runs = 0;

  beforeEach(async () => {
    store.clear();
    runs = 0;
    consume.mockReset().mockResolvedValue({ allowed: true, meter: 'analyses', used: 1, limit: 10 });
    refund.mockReset().mockResolvedValue(undefined);
    app = buildServer();
    // a route that sends its own reply (the shape suggestions use) behind withMeter
    app.post('/__selfsend', async (request, reply) => {
      await withMeter(request, reply, 'analyses', async () => {
        runs += 1;
        return reply.status(200).send({ ok: true, runs });
      });
    });
    app.get('/__dup', async () => {
      throw Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
    });
    await app.ready();
  });

  afterEach(async () => {
    await app.close();
    await eventDispatcher.close();
  });

  const auth = () => ({ authorization: `Bearer ${app.jwt.sign({ sub: 'user-1', role: 'CANDIDATE' })}` });

  it('accepts ?token only on the live-update stream, not on other routes', async () => {
    const token = app.jwt.sign({ sub: 'user-1', role: 'CANDIDATE' });
    const res = await app.inject({ method: 'GET', url: `/__dup?token=${token}` });
    expect(res.statusCode).toBe(401);
  });

  it('turns a unique-constraint error (P2002) into 409, not 500', async () => {
    const res = await app.inject({ method: 'GET', url: '/__dup', headers: auth() });
    expect(res.statusCode).toBe(409);
    expect(JSON.parse(res.body).error).toBe('Conflict');
  });

  it('stores what a self-sending route really sent, so a repeat is replayed without running again', async () => {
    const headers = { ...auth(), 'idempotency-key': 'k1', 'content-type': 'application/json' };
    const first = await app.inject({ method: 'POST', url: '/__selfsend', headers, payload: { a: 1 } });
    expect(first.statusCode).toBe(200);
    // the cache write finishes a moment after the client has its answer
    for (let i = 0; i < 50 && ![...store.values()].some((v) => v.includes('COMPLETED')); i++) {
      await new Promise((r) => setTimeout(r, 10));
    }
    const cached = [...store.entries()].find(([k]) => k.startsWith('idempotency:'));
    expect(cached).toBeTruthy();
    expect(JSON.parse(cached![1]).responseBody).toEqual({ ok: true, runs: 1 });

    const second = await app.inject({ method: 'POST', url: '/__selfsend', headers, payload: { a: 1 } });
    expect(second.statusCode).toBe(200);
    expect(second.headers['x-idempotency-replay']).toBe('true');
    expect(JSON.parse(second.body)).toEqual({ ok: true, runs: 1 });
    expect(runs).toBe(1);
  });

  it('recognises a reply object but not plain data', () => {
    expect(isReplyLike({ send: () => 1, raw: {} })).toBe(true);
    expect(isReplyLike({ ok: true })).toBe(false);
    expect(isReplyLike(null)).toBe(false);
  });

  it('health answer carries no error text', async () => {
    const prisma = await import('../db/prisma.js');
    (prisma.checkDatabaseHealth as any).mockResolvedValueOnce({
      status: 'unhealthy',
      latencyMs: 5,
      error: 'connect ECONNREFUSED 10.0.0.5:5432 user=admin',
    });
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(503);
    expect(res.body).not.toContain('10.0.0.5');
    expect(JSON.parse(res.body).services.postgres).toEqual({ status: 'unhealthy', latencyMs: 5 });
  });
});
