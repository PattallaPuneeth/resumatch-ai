import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import crypto from 'crypto';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../server.js';
import { prisma } from '../db/prisma.js';
import { validateProductionBootGuard, env } from '../config/env.js';
import { ensureAdminAccount } from '../services/adminAccount.js';
import { cleanupTestUser, createTestUserAndSession, type TestAuthSession } from './testAuthHelper.js';

// Files live in storage this test does not run; it only checks which ones are asked to go
const removed = vi.hoisted(() => [] as string[]);
vi.mock('../storage/s3.js', async (original) => ({
  ...(await original<typeof import('../storage/s3.js')>()),
  deleteStorageObject: vi.fn(async (key: string) => void removed.push(key)),
}));

const tag = crypto.randomUUID().slice(0, 8);

describe('Admin page', () => {
  let app: FastifyInstance;
  let admin: TestAuthSession;
  let person: TestAuthSession;
  const extra: string[] = [];

  const get = (url: string, headers: Record<string, string>) => app.inject({ method: 'GET', url, headers });

  beforeAll(async () => {
    app = buildServer();
    await app.ready();
    admin = await createTestUserAndSession(app, { username: `boss_${tag}`, role: 'ADMIN' });
    person = await createTestUserAndSession(app, { username: `person_${tag}` });
    const job = await prisma.job.create({
      data: { userId: person.userId, title: 'Java Developer', company: 'Company A', rawDescription: 'Java' },
    });
    for (const n of [1, 2]) {
      const resume = await prisma.resume.create({
        data: {
          userId: person.userId,
          originalFilename: `resume${n}.pdf`,
          storageKey: `${tag}/secret-key-${n}`,
          mimeType: 'application/pdf',
          sizeBytes: 1000 * n,
          status: 'PARSED',
          parsedResume: {
            create: {
              rawText: 'the full resume text',
              candidateName: `Person A ${tag}`,
              contactInfo: { email: 'a@example.com', phone: '9000000000' },
            },
          },
        },
      });
      if (n === 1) await prisma.match.create({ data: { resumeId: resume.id, jobId: job.id, finalScore: 72 } });
    }
  });

  afterAll(async () => {
    for (const id of [admin.userId, person.userId, ...extra]) await cleanupTestUser(id);
    await app.close();
  });

  it('refuses logged-out visitors, normal users and the service token', async () => {
    for (const url of ['/v1/admin/users', `/v1/admin/users/${person.userId}`]) {
      expect((await get(url, {})).statusCode).toBe(401);
      expect((await get(url, person.authHeader)).statusCode).toBe(403);
      expect((await get(url, { 'x-internal-token': env.INTERNAL_API_TOKEN })).statusCode).toBeGreaterThanOrEqual(401);
    }
  });

  it('trusts the database, not the role written in a token', async () => {
    const forged = app.jwt.sign({ sub: person.userId, sid: person.sessionId, username: 'x', role: 'ADMIN' });
    expect((await get('/v1/admin/users', { authorization: `Bearer ${forged}` })).statusCode).toBe(403);
  });

  it('lists people with their counts, and finds them by username or resume name', async () => {
    for (const search of [`PERSON_${tag}`, `person a ${tag}`]) {
      const res = await get(`/v1/admin/users?search=${encodeURIComponent(search)}`, admin.authHeader);
      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body.matching).toBe(1);
      expect(body.users[0]).toMatchObject({
        id: person.userId,
        username: `person_${tag}`,
        name: `Person A ${tag}`,
        resumes: 2,
        jobs: 1,
        matches: 1,
        storageBytes: 3000,
      });
    }
    expect((await get(`/v1/admin/users?search=boss_${tag}`, admin.authHeader)).json().users).toEqual([]);
    expect((await get('/v1/admin/users?limit=5000', admin.authHeader)).statusCode).toBe(400);
  });

  it('shows one person, never secrets, and writes the visit to the security log', async () => {
    const res = await get(`/v1/admin/users/${person.userId}`, admin.authHeader);
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.resumes).toHaveLength(2);
    expect(body.resumes[0]).toMatchObject({ email: 'a@example.com', phone: '9000000000', status: 'PARSED' });
    expect(body.matches[0]).toMatchObject({ score: 72, job: 'Java Developer', resume: 'resume1.pdf' });
    expect(res.body).not.toMatch(/argon2|passwordHash|tokenHash|codeHash|secret-key|full resume text/);
    expect(
      await prisma.auditLog.count({ where: { event: 'ADMIN_VIEWED_USER', userId: admin.userId, entityId: person.userId } })
    ).toBe(1);
    expect((await get(`/v1/admin/users/${crypto.randomUUID()}`, admin.authHeader)).statusCode).toBe(404);
  });

  it('never turns an existing normal account into an admin', async () => {
    expect(await ensureAdminAccount(person.user.username, 'admin123')).toBe('name-taken');
    expect((await prisma.user.findUniqueOrThrow({ where: { id: person.userId } })).role).toBe('CANDIDATE');
  });

  it('refuses every admin action to a normal user, and changes nothing', async () => {
    const other = await createTestUserAndSession(app);
    extra.push(other.userId);
    const base = `/v1/admin/users/${other.userId}`;
    for (const [method, url, payload] of [
      ['PUT', `${base}/blocked`, { blocked: true }],
      ['POST', `${base}/logout`, {}],
      ['PUT', `${base}/plan`, { planKey: 'demo' }],
      ['DELETE', base, undefined],
    ] as const) {
      const res = await app.inject({ method, url, payload, headers: person.authHeader });
      expect(res.statusCode, `${method} ${url}`).toBe(403);
    }
    const after = await prisma.user.findUniqueOrThrow({ where: { id: other.userId } });
    expect(after).toMatchObject({ blockedAt: null, planKey: 'unlimited' });
  });

  it('counts sign-ups per day', async () => {
    const body = (await get('/v1/admin/summary', admin.authHeader)).json();
    expect(body.joined).toHaveLength(30);
    expect(body.joined[29].people).toBeGreaterThanOrEqual(1);
    expect(body.totals.people).toBeGreaterThanOrEqual(1);
  });

  it('blocks a person, keeps their data, and lets them back in', async () => {
    const act = (blocked: unknown) =>
      app.inject({ method: 'PUT', url: `/v1/admin/users/${person.userId}/blocked`, payload: { blocked }, headers: admin.authHeader });
    const login = () =>
      app.inject({ method: 'POST', url: '/v1/auth/login', payload: { username: person.user.username, password: 'SecurePassword123!' } });
    expect((await act('yes')).statusCode).toBe(400);
    expect((await act(true)).statusCode).toBe(200);
    expect((await get('/v1/auth/me', person.authHeader)).statusCode).toBe(401);
    const refused = await login();
    expect(refused.statusCode).toBe(403);
    expect(refused.json().detail).toContain('blocked');
    expect((await get(`/v1/admin/users?show=blocked&search=${tag}`, admin.authHeader)).json().matching).toBe(1);
    expect(await prisma.resume.count({ where: { userId: person.userId } })).toBe(2);

    // A session made in the same moment as the block cannot be renewed either
    const late = await createTestUserAndSession(app);
    extra.push(late.userId);
    await prisma.user.update({ where: { id: late.userId }, data: { blockedAt: new Date() } });
    const refresh = await app.inject({ method: 'POST', url: '/v1/auth/refresh', payload: { refreshToken: late.refreshToken } });
    expect(refresh.statusCode).toBe(403);

    expect((await act(false)).statusCode).toBe(200);
    expect((await login()).statusCode).toBe(200);
  });

  it('changes the plan and logs a person out', async () => {
    const plan = (planKey: string) =>
      app.inject({ method: 'PUT', url: `/v1/admin/users/${person.userId}/plan`, payload: { planKey }, headers: admin.authHeader });
    expect((await plan('no-such-plan')).statusCode).toBe(400);
    expect((await plan('demo')).statusCode).toBe(200);
    expect((await get(`/v1/admin/users/${person.userId}`, admin.authHeader)).json()).toMatchObject({ planKey: 'demo', checksLimit: 10, openSessions: 1 });
    const out = await app.inject({ method: 'POST', url: `/v1/admin/users/${person.userId}/logout`, headers: admin.authHeader });
    expect(out.statusCode).toBe(200);
    expect(await prisma.session.count({ where: { userId: person.userId, revokedAt: null } })).toBe(0);
  });

  it('deletes one resume, one job, then the whole account with its files', async () => {
    const del = (path: string, who = person.userId) =>
      app.inject({ method: 'DELETE', url: `/v1/admin/users/${who}${path}`, headers: admin.authHeader });
    const [first] = await prisma.resume.findMany({ where: { userId: person.userId }, orderBy: { createdAt: 'asc' } });
    const job = await prisma.job.findFirstOrThrow({ where: { userId: person.userId } });

    // An item is only found under its own owner
    expect((await del(`/resumes/${first.id}`, extra[0])).statusCode).toBe(404);
    expect((await del(`/jobs/${job.id}`, extra[0])).statusCode).toBe(404);

    expect((await del(`/resumes/${first.id}`)).statusCode).toBe(200);
    expect(removed).toEqual([first.storageKey]);
    expect((await del(`/jobs/${job.id}`)).statusCode).toBe(200);
    expect(await prisma.resume.count({ where: { userId: person.userId } })).toBe(1);

    expect((await del('')).statusCode).toBe(200);
    expect(removed).toHaveLength(2);
    expect(await prisma.user.findUnique({ where: { id: person.userId } })).toBeNull();
    expect(await prisma.resume.count({ where: { userId: person.userId } })).toBe(0);
    expect(await prisma.auditLog.count({ where: { event: 'ADMIN_DELETED_USER', entityId: person.userId } })).toBe(1);

    // The admin account cannot remove itself
    expect((await del('', admin.userId)).statusCode).toBe(404);
  });

  it('makes the admin account from the settings, and it can log in', async () => {
    const name = `adm${tag}`;
    expect(await ensureAdminAccount(undefined, undefined)).toBe('off');
    expect(await ensureAdminAccount(name, 'admin123')).toBe('created');
    expect(await ensureAdminAccount(name, 'admin123')).toBe('unchanged');
    const { userId } = await prisma.credential.findUniqueOrThrow({ where: { usernameLower: name } });
    extra.push(userId);

    const login = (password: string) =>
      app.inject({ method: 'POST', url: '/v1/auth/login', payload: { username: name, password } });
    const first = await login('admin123');
    expect(first.statusCode).toBe(200);
    expect(first.json().user.role).toBe('ADMIN');

    expect(await ensureAdminAccount(name, 'another-pass')).toBe('password-updated');
    expect(await prisma.session.count({ where: { userId, revokedAt: null } })).toBe(0);
    expect((await login('admin123')).statusCode).toBe(401);
  });

  it('refuses a weak admin password on a public host', () => {
    const check = (ADMIN_PASSWORD: string) => () =>
      validateProductionBootGuard({ ...env, ADMIN_USERNAME: 'admin', ADMIN_PASSWORD }, { enforceStrict: true });
    expect(check('admin123')).toThrow(/ADMIN_PASSWORD is too weak/);
    let message = "";
    try {
      check("Neem-Tree-Rain-4821")();
    } catch (err) {
      message = String(err);
    }
    expect(message).not.toContain("ADMIN_PASSWORD");
  });
});
