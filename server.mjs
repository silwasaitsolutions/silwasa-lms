import { existsSync } from 'node:fs';
import http from 'node:http';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import next from 'next';

const rootDir = dirname(fileURLToPath(import.meta.url));
const webDir = resolve(rootDir, 'apps/web');
const apiAppPath = resolve(rootDir, 'apps/api/dist/app.js');
const apiDbPath = resolve(rootDir, 'apps/api/dist/config/database.js');
const apiEnvPath = resolve(rootDir, 'apps/api/dist/config/env.js');

if (!globalThis.process.env.NODE_ENV) {
  globalThis.process.env.NODE_ENV = 'production';
}

const rootEnvPath = resolve(rootDir, '.env');
if (existsSync(rootEnvPath)) {
  dotenv.config({ path: rootEnvPath });
}
const appsApiEnvPath = resolve(rootDir, 'apps/api/.env');
if (!globalThis.process.env.DATABASE_URL && existsSync(appsApiEnvPath)) {
  dotenv.config({ path: appsApiEnvPath });
}

if (!existsSync(apiAppPath)) {
  throw new Error(
    `API build output not found at ${apiAppPath}. Run "pnpm run build" before starting server.mjs.`,
  );
}

const port = Number(globalThis.process.env.PORT || '3000');
const hostname = globalThis.process.env.HOSTNAME || '0.0.0.0';

if (!globalThis.process.env.API_INTERNAL_URL) {
  globalThis.process.env.API_INTERNAL_URL = `http://127.0.0.1:${port}/api/v1`;
}

const [{ createApp }, { prisma }, { env }] = await Promise.all([
  import(new URL(`file:///${apiAppPath.replace(/\\/g, '/')}`).href),
  import(new URL(`file:///${apiDbPath.replace(/\\/g, '/')}`).href),
  import(new URL(`file:///${apiEnvPath.replace(/\\/g, '/')}`).href),
]);

const createNextApp = typeof next === 'function' ? next : next.default;
const nextApp = createNextApp({
  dev: false,
  dir: webDir,
  hostname,
  port,
});

await nextApp.prepare();
const nextHandle = nextApp.getRequestHandler();
const apiApp = createApp();

const server = http.createServer((req, res) => {
  const pathname = (req.url || '/').split('?')[0];
  if (
    pathname === '/api' ||
    pathname.startsWith('/api/') ||
    pathname === '/uploads' ||
    pathname.startsWith('/uploads/')
  ) {
    return apiApp(req, res);
  }
  return nextHandle(req, res);
});

server.listen(port, hostname, () => {
  globalThis.console.log(
    `[lms] Combined LMS server listening on http://${hostname}:${port} (env=${env.NODE_ENV})`,
  );
});

let shuttingDown = false;
async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  globalThis.console.log(`[lms] Received ${signal}, shutting down combined server...`);
  server.close(async () => {
    await prisma.$disconnect();
    globalThis.process.exit(0);
  });
}

globalThis.process.on('SIGINT', () => void shutdown('SIGINT'));
globalThis.process.on('SIGTERM', () => void shutdown('SIGTERM'));
