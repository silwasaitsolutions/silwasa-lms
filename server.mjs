import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';

const rootDir = dirname(fileURLToPath(import.meta.url));
const runner = resolve(rootDir, 'apps/web/scripts/run-next.mjs');
const extraArgs = globalThis.process.argv.slice(2);

const child = spawn(globalThis.process.execPath, [runner, 'start', ...extraArgs], {
  cwd: resolve(rootDir, 'apps/web'),
  stdio: 'inherit',
  env: { ...globalThis.process.env },
});

child.on('error', (err) => {
  throw err;
});

child.on('exit', (code) => {
  globalThis.process.exit(code ?? 0);
});

globalThis.process.on('SIGINT', () => {
  if (child.exitCode === null) child.kill('SIGINT');
});
globalThis.process.on('SIGTERM', () => {
  if (child.exitCode === null) child.kill('SIGTERM');
});
