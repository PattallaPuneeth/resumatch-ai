import type { FastifyBaseLogger } from 'fastify';
import { prisma } from '../db/prisma.js';
import { deleteStorageObject } from '../storage/s3.js';

/** Removes a user with their files, resumes, jobs and results. The security log has no link to the user row, so it stays. */
export async function deleteUserAccount(userId: string, log: FastifyBaseLogger): Promise<void> {
  const resumes = await prisma.resume.findMany({
    where: { userId },
    select: { id: true, storageKey: true },
  });

  for (const resume of resumes) {
    try {
      await deleteStorageObject(resume.storageKey);
    } catch (err) {
      log.warn({ err, storageKey: resume.storageKey }, 'Failed to delete S3 storage object during account deletion');
    }
  }

  await prisma.$transaction(async (tx) => {
    // Jobs would only lose their owner, so they are deleted by hand
    await tx.job.deleteMany({ where: { userId } });
    // Cascades to resumes, parsed data, chunks, credentials, sessions and recovery codes
    await tx.user.delete({ where: { id: userId } });
  });
}
