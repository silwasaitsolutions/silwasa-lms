import { createApp } from './app.js';
import { env } from './config/env.js';
import { prisma } from './config/database.js';
import { logger } from './utils/logger.js';

const app = createApp();

const server = app.listen(env.API_PORT, () => {
  logger.info('LMS API server started', {
    port: env.API_PORT,
    env: env.NODE_ENV,
    docsUrl: `${env.API_URL}/api/docs`,
  });
});

async function shutdown(signal: string): Promise<void> {
  logger.info('Shutting down LMS API server', { signal });
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));
