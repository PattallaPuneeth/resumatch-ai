import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify';
import type { Prisma } from '@prisma/client';
import { z } from 'zod';
import { logAuthAudit } from '../auth/audit.js';
import { scaledRateLimit } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { asOpenApiSchema } from '../plugins/swagger.js';
import { usageService } from '../services/usageService.js';

const listQuerySchema = z.object({
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'most_resumes']).default('newest'),
  offset: z.coerce.number().int().min(0).default(0),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

const userParamsSchema = z.object({ id: z.string().min(1).max(64) });

const SORTS: Record<z.infer<typeof listQuerySchema>['sort'], Prisma.UserOrderByWithRelationInput[]> = {
  newest: [{ createdAt: 'desc' }, { id: 'asc' }],
  oldest: [{ createdAt: 'asc' }, { id: 'asc' }],
  most_resumes: [{ resumes: { _count: 'desc' } }, { createdAt: 'desc' }, { id: 'asc' }],
};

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
      const { search, sort, offset, limit } = parsed.data;

      const where: Prisma.UserWhereInput = search
        ? {
            AND: [
              PEOPLE,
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
        : PEOPLE;

      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
      const [matching, people, newThisWeek, resumes, jobs, matches, users] = await Promise.all([
        prisma.user.count({ where }),
        prisma.user.count({ where: PEOPLE }),
        prisma.user.count({ where: { AND: [PEOPLE, { createdAt: { gte: weekAgo } }] } }),
        prisma.resume.count({ where: { user: PEOPLE } }),
        prisma.job.count({ where: { user: PEOPLE } }),
        prisma.match.count({ where: { resume: { user: PEOPLE } } }),
        prisma.user.findMany({
          where,
          orderBy: SORTS[sort],
          skip: offset,
          take: limit,
          select: {
            id: true,
            fullName: true,
            createdAt: true,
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
        totals: { people, newThisWeek, resumes, jobs, matches },
        matching,
        offset,
        limit,
        users: users.map((u) => ({
          id: u.id,
          username: u.credential?.username ?? null,
          name: u.fullName ?? u.resumes.map((r) => text(r.parsedResume?.candidateName)).find(Boolean) ?? null,
          createdAt: u.createdAt,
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

      const [matches, matchCount, usage, activity, logins] = await Promise.all([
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
        planName: usage.planName,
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
};
