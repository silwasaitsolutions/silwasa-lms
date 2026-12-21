import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const nextBin = require.resolve('next/dist/bin/next');
const args = globalThis.process.argv.slice(2);

// Next.js production builds and servers crash during static prerendering (/404, App Router hooks)
// when a hosting environment injects NODE_ENV=development into the build container.
const result = spawnSync(globalThis.process.execPath, [nextBin, ...args], {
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
