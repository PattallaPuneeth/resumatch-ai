import { prisma } from '../db/prisma.js';

/**
 * Whether this user allowed AI providers to see the personal details in their resume.
 * Anything other than a clear yes (no user, database error) means no.
 */
export async function sharesPersonalInfoWithAi(userId: string): Promise<boolean> {
  try {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { aiSharePersonalInfo: true },
    });
    return user?.aiSharePersonalInfo === true;
  } catch {
    return false;
  }
}
