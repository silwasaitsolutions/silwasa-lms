import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import http from 'node:http';
import net from 'node:net';

const require = createRequire(import.meta.url);
const scriptDir = dirname(fileURLToPath(import.meta.url));
const webDir = resolve(scriptDir, '..');
const repoRoot = resolve(webDir, '../..');
const sharedDir = resolve(repoRoot, 'packages/shared');
const sharedDistEntry = resolve(sharedDir, 'dist/index.js');
const apiDir = resolve(repoRoot, 'apps/api');
const apiDistEntry = resolve(apiDir, 'dist/server.js');
const args = globalThis.process.argv.slice(2);

function runOrExit(cmdArgs, cwd) {
  const result = spawnSync(globalThis.process.execPath, cmdArgs, {
    cwd,
    stdio: 'inherit',
    env: { ...globalThis.process.env },
  });
  if (result.error) {
    throw result.error;
  }
  if ((result.status ?? 1) !== 0) {
    globalThis.process.exit(result.status ?? 1);
  }
}

function isPortOpen(port, host = '127.0.0.1') {
  return new Promise((resolvePromise) => {
    const socket = net.createConnection({ port: Number(port), host });
    const done = (open) => {
      socket.destroy();
      resolvePromise(open);
    };
    socket.setTimeout(300);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

function getFreePort(host = '127.0.0.1') {
  return new Promise((resolvePromise, rejectPromise) => {
    const srv = net.createServer();
    srv.unref();
    srv.on('error', rejectPromise);
    srv.listen(0, host, () => {
      const addr = srv.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      srv.close(() => resolvePromise(port));
    });
  });
}

async function waitForPort(port, child, timeoutMs = 15000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (child && child.exitCode !== null) {
      return false;
    }
    if (await isPortOpen(port)) {
      return true;
    }
    await new Promise((r) => globalThis.setTimeout(r, 150));
  }
  return false;
}

function extractFlagPort(argv) {
  for (let i = 0; i < argv.length; i += 1) {
    if ((argv[i] === '-p' || argv[i] === '--port') && argv[i + 1]) {
      return argv[i + 1];
    }
    if (argv[i].startsWith('--port=')) {
      return argv[i].slice('--port='.length);
    }
  }
  return null;
}

function stripPortFlags(argv) {
  const cleaned = [];
  for (let i = 0; i < argv.length; i += 1) {
    if ((argv[i] === '-p' || argv[i] === '--port') && argv[i + 1]) {
      i += 1;
      continue;
    }
    if (argv[i].startsWith('--port=')) {
      continue;
    }
    cleaned.push(argv[i]);
  }
  return cleaned;
}

function isApiPath(reqUrl = '/') {
  const pathname = reqUrl.split('?')[0];
  return (
    pathname === '/api/v1' ||
    pathname.startsWith('/api/v1/') ||
    pathname === '/api/docs' ||
    pathname.startsWith('/api/docs/') ||
    pathname === '/api/docs.json' ||
    pathname === '/uploads' ||
    pathname.startsWith('/uploads/')
  );
}

function createCleanPnpmEnv(nodeEnv) {
  const clean = {};
  for (const [key, value] of Object.entries(globalThis.process.env)) {
    if (
      key === 'INIT_CWD' ||
      key === 'PNPM_PACKAGE_NAME' ||
      key.startsWith('npm_package_') ||
      key.startsWith('npm_config_')
    ) {
      continue;
    }
    clean[key] = value;
  }
  clean.NODE_ENV = nodeEnv;
  return clean;
}

function runPnpmOrExit(pnpmArgs, cwd, nodeEnv = 'production') {
  const pnpmCmd = globalThis.process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  const result = spawnSync(pnpmCmd, pnpmArgs, {
    cwd,
    stdio: 'inherit',
    shell: globalThis.process.platform === 'win32',
    env: createCleanPnpmEnv(nodeEnv),
  });
  if (result.error) {
    throw result.error;
  }
  if ((result.status ?? 1) !== 0) {
    globalThis.process.exit(result.status ?? 1);
  }
}

if (args[0] === 'build') {
  if (!existsSync(sharedDistEntry)) {
    const tsupBin = require.resolve('tsup/dist/cli-default.js', { paths: [sharedDir, webDir] });
    runOrExit([tsupBin, 'src/index.ts', '--format', 'esm,cjs', '--dts', '--clean'], sharedDir);
  }

  // If the build runs inside apps/web directly (e.g., Hostinger rootDirectory=apps/web where
  // initial `pnpm install` only scoped @lms/web + @lms/shared), install and build @lms/api across
  // the full workspace so same-domain runtime can boot Express alongside Next.js.
  const apiPrismaBin = resolve(apiDir, 'node_modules/.bin/prisma');
  const apiExpressDir = resolve(apiDir, 'node_modules/express');
  const apiClientDir = resolve(apiDir, 'node_modules/@prisma/client');
  if (existsSync(resolve(apiDir, 'package.json')) && !existsSync(apiDistEntry)) {
    if (!existsSync(apiPrismaBin) || !existsSync(apiExpressDir) || !existsSync(apiClientDir)) {
      runPnpmOrExit(['install', '--prod=false'], repoRoot, 'development');
    }

    runPnpmOrExit(['--filter', '@lms/api', 'db:generate'], repoRoot, 'production');
    runPnpmOrExit(
      ['--filter', '@lms/api', 'exec', 'tsc', '-p', 'tsconfig.build.json'],
      repoRoot,
      'production',
    );
  }

  const nextBin = require.resolve('next/dist/bin/next');
  const buildResult = spawnSync(globalThis.process.execPath, [nextBin, ...args], {
    cwd: webDir,
    stdio: 'inherit',
    env: {
      ...globalThis.process.env,
      NODE_ENV: 'production',
    },
  });
  if (buildResult.error) {
    throw buildResult.error;
  }
  globalThis.process.exit(buildResult.status ?? 1);
}

const nextBin = require.resolve('next/dist/bin/next');
const publicPort = Number(extractFlagPort(args) || globalThis.process.env.PORT || '3000');
const hasDbConfig =
  Boolean(globalThis.process.env.DATABASE_URL?.trim()) || existsSync(resolve(apiDir, '.env'));

const shouldRunUnifiedGateway =
  args[0] === 'start' &&
  globalThis.process.env.DISABLE_EMBEDDED_API !== 'true' &&
  existsSync(apiDistEntry) &&
  hasDbConfig;

if (!shouldRunUnifiedGateway) {
  const standaloneArgs = [...args];
  if (
    standaloneArgs[0] === 'start' &&
    !standaloneArgs.includes('-p') &&
    !standaloneArgs.includes('--port')
  ) {
    standaloneArgs.push('--port', String(publicPort));
  }

  // Next.js production builds and servers crash during static prerendering (/404, App Router hooks)
  // when a hosting environment injects NODE_ENV=development into the build container.
  const child = spawn(globalThis.process.execPath, [nextBin, ...standaloneArgs], {
    cwd: webDir,
    stdio: 'inherit',
    env: {
      ...globalThis.process.env,
      NODE_ENV: 'production',
    },
  });
  child.on('exit', (code) => globalThis.process.exit(code ?? 0));
  globalThis.process.on('SIGINT', () => child.kill('SIGINT'));
  globalThis.process.on('SIGTERM', () => child.kill('SIGTERM'));
} else {
  let internalApiPort = Number(globalThis.process.env.API_PORT || '4000');
  if (!internalApiPort || internalApiPort === publicPort) {
    internalApiPort = await getFreePort();
  }
  const internalWebPort = await getFreePort();

  let apiChild = null;
  if (!(await isPortOpen(internalApiPort))) {
    apiChild = spawn(globalThis.process.execPath, [apiDistEntry], {
      cwd: apiDir,
      stdio: 'inherit',
      env: {
        ...globalThis.process.env,
        NODE_ENV: 'production',
        API_PORT: String(internalApiPort),
      },
    });
    const apiReady = await waitForPort(internalApiPort, apiChild, 15000);
    if (!apiReady && apiChild.exitCode !== null) {
      globalThis.console.error(
        `[lms] Embedded API process exited early with code ${apiChild.exitCode}.`,
      );
    }
  }

  const nextStartArgs = [...stripPortFlags(args), '-H', '127.0.0.1', '-p', String(internalWebPort)];
  const apiInternalUrl =
    globalThis.process.env.API_INTERNAL_URL || `http://127.0.0.1:${internalApiPort}/api/v1`;

  const nextChild = spawn(globalThis.process.execPath, [nextBin, ...nextStartArgs], {
    cwd: webDir,
    stdio: 'inherit',
    env: {
      ...globalThis.process.env,
      NODE_ENV: 'production',
      API_INTERNAL_URL: apiInternalUrl,
    },
  });

  const webReady = await waitForPort(internalWebPort, nextChild, 15000);
  if (!webReady) {
    globalThis.console.error('[lms] Next.js server failed to become ready.');
    if (apiChild && apiChild.exitCode === null) apiChild.kill('SIGTERM');
    if (nextChild.exitCode === null) nextChild.kill('SIGTERM');
    globalThis.process.exit(1);
  }

  const gateway = http.createServer((req, res) => {
    const targetPort = isApiPath(req.url) ? internalApiPort : internalWebPort;
    const headers = { ...req.headers };
    if (!headers['x-forwarded-host'] && headers.host) {
      headers['x-forwarded-host'] = headers.host;
    }
    if (!headers['x-forwarded-proto']) {
      headers['x-forwarded-proto'] = 'http';
    }

    const proxyReq = http.request(
      {
        hostname: '127.0.0.1',
        port: targetPort,
        path: req.url,
        method: req.method,
        headers,
      },
      (proxyRes) => {
        res.writeHead(proxyRes.statusCode ?? 502, proxyRes.headers);
        proxyRes.pipe(res);
      },
    );

    proxyReq.on('error', (err) => {
      if (!res.headersSent) {
        res.writeHead(502, { 'Content-Type': 'application/json' });
      }
      res.end(
        JSON.stringify({
          success: false,
          message: 'Upstream service unavailable',
          code: 'BAD_GATEWAY',
          detail: err.message,
        }),
      );
    });

    req.pipe(proxyReq);
  });

  gateway.listen(publicPort, '0.0.0.0', () => {
    globalThis.console.log(
      `[lms] Unified same-domain gateway listening on port ${publicPort} (web -> 127.0.0.1:${internalWebPort}, api -> 127.0.0.1:${internalApiPort})`,
    );
  });

  let shuttingDown = false;
  function shutdown(signal) {
    if (shuttingDown) return;
    shuttingDown = true;
    gateway.close();
    if (apiChild && apiChild.exitCode === null) apiChild.kill(signal);
    if (nextChild && nextChild.exitCode === null) nextChild.kill(signal);
  }

  globalThis.process.on('SIGINT', () => shutdown('SIGINT'));
  globalThis.process.on('SIGTERM', () => shutdown('SIGTERM'));

  nextChild.on('exit', (code) => {
    shutdown('SIGTERM');
    globalThis.process.exit(code ?? 0);
  });
}
