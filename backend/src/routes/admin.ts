import type { FastifyPluginAsync, FastifyReply, FastifyRequest, FastifySchema } from 'fastify';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { logAuthAudit } from '../auth/audit.js';
import { scaledRateLimit } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { asOpenApiSchema } from '../plugins/swagger.js';
import { deleteResumeOf } from './resumeController.js';
import { deleteUserAccount } from '../services/deleteAccount.js';
import { usageService } from '../services/usageService.js';

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'most_resumes']).default('newest'),
  show: z.enum(['all', 'with_resumes', 'no_resumes', 'blocked']).default('all'),
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const userParamsSchema = z.object({ id: z.string().min(1).max(64) });
const itemParamsSchema = userParamsSchema.extend({ itemId: z.string().min(1).max(64) });
const blockBodySchema = z.object({ blocked: z.boolean() });
const planBodySchema = z.object({ planKey: z.string().min(1).max(64) });

const SORTS: Record<z.infer<typeof listQuerySchema>['sort'], Prisma.UserOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'asc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  most_resumes: [{ resumes: { _count: 'desc' } }, { createdAt: 'desc' }, { id: 'asc' }],
};

const SHOW: Record<z.infer<typeof listQuerySchema>['show'], Prisma.UserWhereInput> = {
  all: {},
  with_resumes: { resumes: { some: {} } },
  no_resumes: { resumes: { none: {} } },
  blocked: { blockedAt: { not: null } },
};

const CHART_DAYS = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

// The admin's own account is not a "person using the site"
const PEOPLE: Prisma.UserWhereInput = { role: { not: 'ADMIN' } };

function problem(request: FastifyRequest, reply: FastifyReply, status: number, title: string, detail: string) {
  return reply
    .status(status)
    .header('Content-Type', 'application/problem+json; charset=utf-8')
    .send({ type: `https://httpstatuses.com/${status}`, title, status, detail, instance: request.url });
}

const text = (value: unknown): string | null => (typeof value === 'string' && value.trim() ? value.trim() : null);

async function lastLogins(userIds: string[]): Promise<Map<string, Date>> {
  const rows = await prisma.auditLog.groupBy({
    by: ['userId'],
    where: { userId: { in: userIds }, event: { in: ['LOGIN_SUCCESS', 'REGISTER'] } },
    _max: { createdAt: true },
  });
  return new Map(rows.flatMap((r) => (r.userId && r._max.createdAt ? [[r.userId, r._max.createdAt] as const] : [])));
}

export const adminRoutes: FastifyPluginAsync = async (app) => {
  // The role is read from the database on every call, so it cannot come from an old or forged token.
  // The internal service token has no user behind it and is refused too.
  const requireAdmin = async (request: FastifyRequest, reply: FastifyReply) => {
    await app.authenticate(request, reply);
    if (reply.sent) return;
    const user = await prisma.user.findUnique({ where: { id: request.user.sub }, select: { role: true } });
    if (user?.role !== 'ADMIN') {
      return problem(request, reply, 403, 'Forbidden', 'Only the admin can open this.');
    }
  };

  const common = {
    config: { rateLimit: { max: scaledRateLimit(120), timeWindow: '1 minute' } },
    preHandler: requireAdmin,
  };

  // GET /v1/admin/summary - totals for the whole site, and sign-ups per day (Indian dates)
  app.get(
    '/v1/admin/summary',
    {
      ...common,
      schema: {
        tags: ['Admin'],
        summary: 'Site totals and sign-ups per day for the last 30 days',
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
      },
    },
    async (_request, reply) => {
      const indianDate = (ms: number) => new Date(ms + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const days = Array.from({ length: CHART_DAYS }, (_, i) => indianDate(Date.now() - (CHART_DAYS - 1 - i) * DAY_MS));
      const since = new Date(`${days[0]}T00:00:00+05:30`);
      const [people, blocked, resumes, jobs, matches, joined] = await Promise.all([
        prisma.user.count({ where: PEOPLE }),
        prisma.user.count({ where: { AND: [PEOPLE, SHOW.blocked] } }),
        prisma.resume.count({ where: { user: PEOPLE } }),
        prisma.job.count({ where: { user: PEOPLE } }),
        prisma.match.count({ where: { resume: { user: PEOPLE } } }),
        prisma.user.findMany({ where: { AND: [PEOPLE, { createdAt: { gte: since } }] }, select: { createdAt: true } }),
      ]);
      const perDay = new Map(days.map((d) => [d, 0]));
      for (const u of joined) {
        const day = indianDate(u.createdAt.getTime());
        perDay.set(day, (perDay.get(day) ?? 0) + 1);
      }
      return reply.send({
        totals: { people, blocked, resumes, jobs, matches },
        joined: days.map((date) => ({ date, people: perDay.get(date) ?? 0 })),
      });
    }
  );

  // GET /v1/admin/users - everyone who signed up, with counts
  app.get(
    '/v1/admin/users',
    {
      ...common,
      schema: {
        tags: ['Admin'],
        summary: 'List every user with their upload and check counts',
        querystring: asOpenApiSchema(listQuerySchema),
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      const parsed = listQuerySchema.safeParse(request.query);
      if (!parsed.success) return problem(request, reply, 400, 'Bad Request', 'Invalid list options.');
      const { search, sort, show, offset, limit } = parsed.data;

      const where: Prisma.UserWhereInput = search
        ? {
            AND: [
              PEOPLE,
              SHOW[show],
              {
                OR: [
                  { credential: { usernameLower: { contains: search.toLowerCase() } } },
                  { email: { contains: search, mode: 'insensitive' } },
                  { fullName: { contains: search, mode: 'insensitive' } },
                  { resumes: { some: { parsedResume: { candidateName: { contains: search, mode: 'insensitive' } } } } },
                ],
              },
            ],
          }
        : { AND: [PEOPLE, SHOW[show]] };

      const [matching, users] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.findMany({
          where,
          orderBy: SORTS[sort],
          skip: offset,
          take: limit,
          select: {
            id: true,
            fullName: true,
            createdAt: true,
            blockedAt: true,
            credential: { select: { username: true } },
            _count: { select: { resumes: true, jobs: true } },
            resumes: {
              orderBy: { createdAt: 'desc' },
              select: {
                sizeBytes: true,
                parsedResume: { select: { candidateName: true } },
                _count: { select: { matches: true } },
              },
            },
          },
        }),
      ]);
      const logins = await lastLogins(users.map((u) => u.id));

      return reply.send({
        matching,
        offset,
        limit,
        users: users.map((u) => ({
          id: u.id,
          username: u.credential?.username ?? null,
          name: u.fullName ?? u.resumes.map((r) => text(r.parsedResume?.candidateName)).find(Boolean) ?? null,
          createdAt: u.createdAt,
          blocked: u.blockedAt !== null,
          lastLoginAt: logins.get(u.id) ?? null,
          resumes: u._count.resumes,
          jobs: u._count.jobs,
          matches: u.resumes.reduce((sum, r) => sum + r._count.matches, 0),
          storageBytes: u.resumes.reduce((sum, r) => sum + r.sizeBytes, 0),
        })),
      });
    }
  );

  // GET /v1/admin/users/:id - one person. Opening it is written to the security log.
  app.get(
    '/v1/admin/users/:id',
    {
      ...common,
      schema: {
        tags: ['Admin'],
        summary: 'Details of one user: contact details, resumes, jobs, matches, usage and recent activity',
        params: asOpenApiSchema(userParamsSchema),
        security: [{ cookieAuth: [] }, { bearerAuth: [] }],
      },
    },
    async (request, reply) => {
      const parsed = userParamsSchema.safeParse(request.params);
      if (!parsed.success) return problem(request, reply, 400, 'Bad Request', 'Invalid user id.');
      const { id } = parsed.data;

      const user = await prisma.user.findFirst({
        where: { AND: [{ id }, PEOPLE] },
        select: {
          id: true,
          fullName: true,
          email: true,
          createdAt: true,
          blockedAt: true,
          planKey: true,
          aiSharePersonalInfo: true,
          credential: { select: { username: true } },
          resumes: {
            orderBy: { createdAt: 'desc' },
            select: {
              id: true,
              originalFilename: true,
              sizeBytes: true,
              status: true,
              errorMessage: true,
              createdAt: true,
              parsedResume: { select: { candidateName: true, contactInfo: true } },
            },
          },
          jobs: {
            orderBy: { createdAt: 'desc' },
            take: 50,
            select: { id: true, title: true, company: true, location: true, createdAt: true },
          },
          _count: { select: { jobs: true } },
        },
      });
      if (!user) return problem(request, reply, 404, 'Not Found', 'User not found.');

      const [matches, matchCount, usage, activity, logins, plans, openSessions] = await Promise.all([
        prisma.match.findMany({
          where: { resume: { userId: id } },
          orderBy: { createdAt: 'desc' },
          take: 50,
          select: {
            id: true,
            finalScore: true,
            createdAt: true,
            resume: { select: { originalFilename: true } },
            job: { select: { title: true, company: true } },
          },
        }),
        prisma.match.count({ where: { resume: { userId: id } } }),
        usageService.getUsage(id),
        prisma.auditLog.findMany({
          where: { userId: id, event: { not: null } },
          orderBy: { createdAt: 'desc' },
          take: 20,
          select: { id: true, event: true, createdAt: true },
        }),
        lastLogins([id]),
        prisma.plan.findMany({ orderBy: { name: 'asc' }, select: { key: true, name: true } }),
        prisma.session.count({
          where: { userId: id, revokedAt: null, usedAt: null, expiresAt: { gt: new Date() } },
        }),
      ]);

      await logAuthAudit({
        event: 'ADMIN_VIEWED_USER',
        userId: request.user.sub,
        entityId: id,
        request,
      });

      return reply.send({
        id: user.id,
        username: user.credential?.username ?? null,
        name: user.fullName ?? user.resumes.map((r) => text(r.parsedResume?.candidateName)).find(Boolean) ?? null,
        email: user.email,
        createdAt: user.createdAt,
        lastLoginAt: logins.get(id) ?? null,
        sharePersonalInfoWithAi: user.aiSharePersonalInfo === true,
        checksThisMonth: usage.meters.analyses.used,
        checksLimit: usage.meters.analyses.limit,
        planKey: user.planKey,
        plans,
        blockedAt: user.blockedAt,
        openSessions,
        resumes: user.resumes.map(({ parsedResume, ...resume }) => {
          const contact = (parsedResume?.contactInfo ?? {}) as Record<string, unknown>;
          return {
            ...resume,
            name: text(parsedResume?.candidateName),
            email: text(contact.email),
            phone: text(contact.phone),
          };
        }),
        jobCount: user._count.jobs,
        jobs: user.jobs,
        matchCount,
        matches: matches.map((m) => ({
          id: m.id,
          score: m.finalScore,
          createdAt: m.createdAt,
          resume: m.resume.originalFilename,
          job: m.job.title,
          company: m.job.company,
        })),
        activity,
      });
    }
  );

  /** Wraps an action on one person: checks the input, finds the person, then runs it. The admin is never a target. */
  const onPerson =
    <P extends z.ZodType<{ id: string }>, B extends z.ZodType>(
      paramsSchema: P,
      bodySchema: B,
      run: (args: {
        params: z.infer<P>;
        body: z.infer<B>;
        username: string | null;
        request: FastifyRequest;
        reply: FastifyReply;
      }) => Promise<unknown>
    ) =>
    async (request: FastifyRequest, reply: FastifyReply) => {
      const params = paramsSchema.safeParse(request.params);
      const body = bodySchema.safeParse(request.body ?? {});
      if (!params.success || !body.success) return problem(request, reply, 400, 'Bad Request', 'Invalid request.');
      const user = await prisma.user.findFirst({
        where: { AND: [{ id: params.data.id }, PEOPLE] },
        select: { credential: { select: { username: true } } },
      });
      if (!user) return problem(request, reply, 404, 'Not Found', 'User not found.');
      return run({ params: params.data, body: body.data, username: user.credential?.username ?? null, request, reply });
    };

  const audit = (
    request: FastifyRequest,
    event: Parameters<typeof logAuthAudit>[0]['event'],
    entityId: string,
    details?: Record<string, unknown>
  ) => logAuthAudit({ event, userId: request.user.sub, entityId, details, request });

  const describe = (summary: string, params: z.ZodType, body?: z.ZodType): FastifySchema => ({
    tags: ['Admin'],
    summary,
    params: asOpenApiSchema(params),
    ...(body ? { body: asOpenApiSchema(body) } : {}),
    security: [{ cookieAuth: [] }, { bearerAuth: [] }],
  });
  const noBody = z.unknown();
  const endSessions = (userId: string) =>
    prisma.session.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: new Date() } });

  // PUT /v1/admin/users/:id/blocked - a blocked user is signed out and cannot log in; their data stays
  app.put(
    '/v1/admin/users/:id/blocked',
    { ...common, schema: describe('Block or unblock a user', userParamsSchema, blockBodySchema) },
    onPerson(userParamsSchema, blockBodySchema, async ({ params, body, request, reply }) => {
      await prisma.user.update({ where: { id: params.id }, data: { blockedAt: body.blocked ? new Date() : null } });
      if (body.blocked) await endSessions(params.id);
      await audit(request, body.blocked ? 'ADMIN_BLOCKED_USER' : 'ADMIN_UNBLOCKED_USER', params.id);
      return reply.send({ blocked: body.blocked });
    })
  );

  // POST /v1/admin/users/:id/logout
  app.post(
    '/v1/admin/users/:id/logout',
    { ...common, schema: describe('Log a user out of every device', userParamsSchema) },
    onPerson(userParamsSchema, noBody, async ({ params, request, reply }) => {
      await endSessions(params.id);
      await audit(request, 'ADMIN_LOGGED_OUT_USER', params.id);
      return reply.send({ loggedOut: true });
    })
  );

  // PUT /v1/admin/users/:id/plan
  app.put(
    '/v1/admin/users/:id/plan',
    { ...common, schema: describe('Change the plan, and so the limits, of a user', userParamsSchema, planBodySchema) },
    onPerson(userParamsSchema, planBodySchema, async ({ params, body, request, reply }) => {
      const plan = await prisma.plan.findUnique({ where: { key: body.planKey }, select: { key: true } });
      if (!plan) return problem(request, reply, 400, 'Bad Request', 'This plan does not exist.');
      await prisma.user.update({ where: { id: params.id }, data: { planKey: plan.key } });
      await audit(request, 'ADMIN_CHANGED_PLAN', params.id, { plan: plan.key });
      return reply.send({ planKey: plan.key });
    })
  );

  // DELETE /v1/admin/users/:id/resumes/:itemId
  app.delete(
    '/v1/admin/users/:id/resumes/:itemId',
    { ...common, schema: describe('Delete one resume of a user, with its file and results', itemParamsSchema) },
    onPerson(itemParamsSchema, noBody, async ({ params, request, reply }) => {
      await deleteResumeOf(params.id, params.itemId, request, reply);
      if (reply.statusCode === 200) await audit(request, 'ADMIN_DELETED_RESUME', params.id, { resumeId: params.itemId });
      return reply;
    })
  );

  // DELETE /v1/admin/users/:id/jobs/:itemId
  app.delete(
    '/v1/admin/users/:id/jobs/:itemId',
    { ...common, schema: describe('Delete one job post of a user, with its results', itemParamsSchema) },
    onPerson(itemParamsSchema, noBody, async ({ params, request, reply }) => {
      const { count } = await prisma.job.deleteMany({ where: { id: params.itemId, userId: params.id } });
      if (!count) return problem(request, reply, 404, 'Not Found', 'Job post not found.');
      await audit(request, 'ADMIN_DELETED_JOB', params.id, { jobId: params.itemId });
      return reply.send({ deleted: true });
    })
  );

  // DELETE /v1/admin/users/:id - for good: account, files, resumes, jobs and results
  app.delete(
    '/v1/admin/users/:id',
    { ...common, schema: describe('Delete a user and everything they uploaded', userParamsSchema) },
    onPerson(userParamsSchema, noBody, async ({ params, username, request, reply }) => {
      await deleteUserAccount(params.id, request.log);
      await audit(request, 'ADMIN_DELETED_USER', params.id, { username });
      return reply.send({ deleted: true });
    })
  );
};
