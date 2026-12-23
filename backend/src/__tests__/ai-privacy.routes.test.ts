/** The user's choice about personal details and AI: saved per user, off unless clearly on, and sent to ML. */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { FastifyInstance } from 'fastify';

vi.mock('../db/prisma.js', () => ({
  prisma: {
    user: { findUnique: vi.fn(), updateMany: vi.fn() },
    auditLog: { create: vi.fn().mockResolvedValue({}) },
    resume: { findUnique: vi.fn() },
    parsedResume: { findUnique: vi.fn() },
  },
  checkDatabaseHealth: vi.fn().mockResolvedValue({ status: 'healthy', latencyMs: 1 }),
}));
vi.mock('../queues/redis.js', () => ({
  redisClient: { quit: vi.fn().mockResolvedValue('OK'), status: 'ready', ping: vi.fn(), connect: vi.fn() },
  checkRedisHealth: vi.fn().mockResolvedValue({ status: 'healthy', latencyMs: 1 }),
}));
vi.mock('../services/meterGuard.js', () => ({
  withMeter: vi.fn(async (_req: unknown, _reply: unknown, _meter: string, run: () => Promise<unknown>) => run()),
}));

import { buildServer } from '../server.js';
import { prisma } from '../db/prisma.js';
import { sharesPersonalInfoWithAi } from '../services/aiPrivacy.js';

const userId = 'a0000000-0000-0000-0000-000000000001';
const resumeId = '88888888-8888-4888-a888-888888888888';
const updateMany = vi.mocked(prisma.user.updateMany);
const findUser = vi.mocked(prisma.user.findUnique);

describe('AI personal info choice', () => {
  let app: FastifyInstance;
  let authorization: string;

  beforeEach(async () => {
    vi.clearAllMocks();
    app = await buildServer();
    await app.ready();
    authorization = `Bearer ${app.jwt.sign({ sub: userId, username: 'person_a' } as any)}`;
  });
  afterEach(async () => {
    vi.unstubAllGlobals();
    await app.close();
  });

  const put = (payload: object, headers: Record<string, string> = { authorization }) =>
    app.inject({ method: 'PUT', url: '/v1/account/ai-privacy', headers, payload });

  it('needs a signed-in user', async () => {
    expect((await put({ sharePersonalInfoWithAi: true }, {})).statusCode).toBe(401);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('accepts only true or false', async () => {
    expect((await put({ sharePersonalInfoWithAi: 'yes' })).statusCode).toBe(400);
    expect((await put({})).statusCode).toBe(400);
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('saves the choice for the signed-in user only', async () => {
    updateMany.mockResolvedValue({ count: 1 });
    const res = await put({ sharePersonalInfoWithAi: true, userId: 'someone-else' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ sharePersonalInfoWithAi: true });
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: userId },
      data: { aiSharePersonalInfo: true, aiShareUpdatedAt: expect.any(Date) },
    });
  });

  it('treats a missing user or a database error as "do not share"', async () => {
    findUser.mockResolvedValueOnce(null);
    expect(await sharesPersonalInfoWithAi(userId)).toBe(false);
    findUser.mockRejectedValueOnce(new Error('db down'));
    expect(await sharesPersonalInfoWithAi(userId)).toBe(false);
  });

  it.each([
    ['improvements', `/v1/resumes/${resumeId}/improvements`, undefined],
    ['rewriter', '/v1/rewriter/bullet', { resumeId, originalBullet: 'Built APIs', sharePersonalInfo: true }],
  ])('%s sends the saved choice, not one from the browser', async (_name, url, payload) => {
    vi.mocked(prisma.resume.findUnique).mockResolvedValue({ id: resumeId, userId, status: 'PARSED' } as any);
    vi.mocked(prisma.parsedResume.findUnique).mockResolvedValue({
      rawText: 'Person A\nBuilt APIs',
      candidateName: 'Person A',
    } as any);
    const mlFetch = vi.fn(async (_url: string, _init: RequestInit) => new Response('{}', { status: 200 }));
    vi.stubGlobal('fetch', mlFetch);

    for (const saved of [false, true]) {
      findUser.mockResolvedValue({ aiSharePersonalInfo: saved } as any);
      const res = await app.inject({ method: 'POST', url, headers: { authorization }, payload });
      expect(res.statusCode).toBe(200);
      const sent = JSON.parse(String(mlFetch.mock.calls.at(-1)![1].body));
      expect(sent).toMatchObject({ sharePersonalInfo: saved, candidateName: 'Person A' });
    }
  });
});
