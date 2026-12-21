import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const scriptDir = dirname(fileURLToPath(import.meta.url));
const webDir = resolve(scriptDir, '..');
const sharedDistEntry = resolve(webDir, '../../packages/shared/dist/index.js');
const sharedDir = resolve(webDir, '../../packages/shared');
const args = globalThis.process.argv.slice(2);

if (args[0] === 'build' && !existsSync(sharedDistEntry)) {
  const tsupBin = require.resolve('tsup/dist/cli-default.js', { paths: [sharedDir, webDir] });
  const sharedBuild = spawnSync(
    globalThis.process.execPath,
    [tsupBin, 'src/index.ts', '--format', 'esm,cjs', '--dts', '--clean'],
    {
      cwd: sharedDir,
      stdio: 'inherit',
      env: { ...globalThis.process.env },
    },
  );
  if ((sharedBuild.status ?? 1) !== 0) {
    globalThis.process.exit(sharedBuild.status ?? 1);
  }
}

const nextArgs = [...args];
if (nextArgs[0] === 'start' && !nextArgs.includes('-p') && !nextArgs.includes('--port')) {
  nextArgs.push('--port', globalThis.process.env.PORT || '3000');
}

const nextBin = require.resolve('next/dist/bin/next');

// Next.js production builds and servers crash during static prerendering (/404, App Router hooks)
// when a hosting environment injects NODE_ENV=development into the build container.
const result = spawnSync(globalThis.process.execPath, [nextBin, ...nextArgs], {
  stdio: 'inherit',
  env: {
    ...globalThis.process.env,
    NODE_ENV: 'production',
  },
});

if (result.error) {
  throw result.error;
}

globalThis.process.exit(result.status ?? 1);
