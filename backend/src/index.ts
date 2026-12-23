import { env } from './config/env.js';
import { prisma } from './db/prisma.js';
import {
  registerScheduledCleanupJob,
  startCleanupWorker,
  stopCleanupWorker,
} from './queues/cleanupQueue.js';
import { ensureAdminAccount } from './services/adminAccount.js';
import { closeDlqQueues } from './queues/dlq.js';
import { redisClient } from './queues/redis.js';
import { buildServer } from './server.js';
import { initTelemetry, shutdownTelemetry } from './telemetry.js';

async function main(): Promise<void> {
  // No-op unless OTEL_EXPORTER_OTLP_ENDPOINT is set (Phase 10B Workstream B)
  initTelemetry('resumatch-backend');
  const app = buildServer();

  const signals: NodeJS.Signals[] = ['SIGINT', 'SIGTERM'];
  for (const signal of signals) {
    process.on(signal, async () => {
      app.log.info(`Received ${signal}. Gracefully shutting down...`);
      try {
        await app.close();
        await stopCleanupWorker().catch(() => {});
        await closeDlqQueues().catch(() => {});
        await prisma.$disconnect();
        await redisClient.quit().catch(() => {});
        await shutdownTelemetry();
        app.log.info('Server and background connections shut down cleanly.');
        process.exit(0);
      } catch (err) {
        app.log.error({ err }, 'Error occurred during graceful shutdown');
        process.exit(1);
      }
    });
  }

  try {
    const address = await app.listen({
      port: env.PORT,
      host: env.HOST,
    });
    app.log.info(`🚀 ResuMatch AI Backend running at ${address}`);

    // A problem with the admin account must not take the site down for everyone else
    try {
      const admin = await ensureAdminAccount();
      if (admin === 'name-taken' || admin === 'bad-name') {
        app.log.error({ result: admin }, 'Admin account not set up: choose another ADMIN_USERNAME');
      } else if (admin !== 'off') {
        app.log.info({ result: admin }, 'Admin account ready');
      }
    } catch (err) {
      app.log.error({ err }, 'Could not set up the admin account');
    }

    // Start 24-hour cleanup worker and register scheduled repeatable job
    startCleanupWorker();
    await registerScheduledCleanupJob();
    app.log.info('Initialized 24-hour maintenance cleanup worker & scheduled repeatable job.');
  } catch (err) {
    app.log.fatal({ err }, 'Fatal error starting server');
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('Fatal initialization error:', err);
  process.exit(1);
});
