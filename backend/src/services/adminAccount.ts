import { env } from '../config/env.js';
import { prisma } from '../db/prisma.js';
import { hashPassword, validateUsernamePolicy, verifyPassword } from '../auth/password.js';

export type AdminAccountResult = 'off' | 'created' | 'unchanged' | 'password-updated' | 'name-taken' | 'bad-name';

/**
 * Creates or updates the one admin account named by ADMIN_USERNAME / ADMIN_PASSWORD.
 * Sign-up can never make an admin. If someone already signed up with that name, their account is
 * left alone: raising it would hand a stranger every user's details.
 */
export async function ensureAdminAccount(
  username = env.ADMIN_USERNAME,
  password = env.ADMIN_PASSWORD
): Promise<AdminAccountResult> {
  if (!username || !password) return 'off';
  const name = username.trim();
  if (!validateUsernamePolicy(name).valid) return 'bad-name';

  const existing = await prisma.credential.findUnique({
    where: { usernameLower: name.toLowerCase() },
    include: { user: { select: { role: true } } },
  });

  if (!existing) {
    await prisma.user.create({
      data: {
        role: 'ADMIN',
        credential: {
          create: { username: name, usernameLower: name.toLowerCase(), passwordHash: await hashPassword(password) },
        },
      },
    });
    return 'created';
  }
  if (existing.user.role !== 'ADMIN') return 'name-taken';
  if (await verifyPassword(existing.passwordHash, password)) return 'unchanged';

  // A changed password signs out every open admin session
  const passwordHash = await hashPassword(password);
  await prisma.$transaction([
    prisma.credential.update({ where: { id: existing.id }, data: { passwordHash } }),
    prisma.session.updateMany({ where: { userId: existing.userId, revokedAt: null }, data: { revokedAt: new Date() } }),
  ]);
  return 'password-updated';
}
