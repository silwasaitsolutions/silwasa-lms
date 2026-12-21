import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const rootDir = dirname(fileURLToPath(import.meta.url));
const runner = resolve(rootDir, 'apps/web/scripts/run-next.mjs');

const result = spawnSync(globalThis.process.execPath, [runner, 'start'], {
  cwd: resolve(rootDir, 'apps/web'),
  stdio: 'inherit',
  env: { ...globalThis.process.env },
});

if (result.error) {
  throw result.error;
}

globalThis.process.exit(result.status ?? 1);
