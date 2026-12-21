import { existsSync } from 'node:fs';
import path from 'node:path';
import { spawn, type ChildProcess } from 'node:child_process';
import net from 'node:net';

type EmbeddedApiResult = {
  ok: boolean;
  baseUrl: string;
  reason?: string;
};

type EmbeddedApiState = {
  child: ChildProcess | null;
  bootPromise: Promise<EmbeddedApiResult> | null;
  lastError: string | null;
  port: number | null;
  exitHookRegistered: boolean;
};

const globalState = globalThis as typeof globalThis & {
  __lmsEmbeddedApiState?: EmbeddedApiState;
};

function getState(): EmbeddedApiState {
  if (!globalState.__lmsEmbeddedApiState) {
    globalState.__lmsEmbeddedApiState = {
      child: null,
      bootPromise: null,
      lastError: null,
      port: null,
      exitHookRegistered: false,
    };
  }
  return globalState.__lmsEmbeddedApiState;
}

function resolveApiDir(): string | null {
  const candidates = [
    path.resolve(process.cwd(), '../../apps/api'),
    path.resolve(process.cwd(), 'apps/api'),
  ];
  for (const dir of candidates) {
    if (existsSync(path.join(dir, 'package.json'))) {
      return dir;
    }
  }
  return null;
}

function isPortOpen(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(300);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

function resolveTargetApiConfig(): { isExternal: boolean; baseUrl: string; port: number } {
  const internalUrl = process.env.API_INTERNAL_URL?.trim().replace(/\/+$/, '');
  if (internalUrl) {
    try {
      const parsed = new URL(internalUrl);
      const isLoopback = parsed.hostname === '127.0.0.1' || parsed.hostname === 'localhost';
      const port = parsed.port ? Number(parsed.port) : parsed.protocol === 'https:' ? 443 : 80;
      return { isExternal: !isLoopback, baseUrl: internalUrl, port };
    } catch {
      // Fallback to default local port
    }
  }

  const state = getState();
  if (state.port) {
    return {
      isExternal: false,
      baseUrl: `http://127.0.0.1:${state.port}/api/v1`,
      port: state.port,
    };
  }

  const publicPort = Number(process.env.PORT || '3000');
  let apiPort = Number(process.env.API_PORT || '4000');
  if (!apiPort || apiPort === publicPort) {
    apiPort = publicPort + 1;
  }

  return {
    isExternal: false,
    baseUrl: `http://127.0.0.1:${apiPort}/api/v1`,
    port: apiPort,
  };
}

export async function ensureEmbeddedApiRunning(): Promise<EmbeddedApiResult> {
  const target = resolveTargetApiConfig();
  if (target.isExternal) {
    return { ok: true, baseUrl: target.baseUrl };
  }

  if (await isPortOpen(target.port)) {
    return { ok: true, baseUrl: target.baseUrl };
  }

  if (process.env.DISABLE_EMBEDDED_API === 'true') {
    return {
      ok: false,
      baseUrl: target.baseUrl,
      reason: `API is not listening on ${target.baseUrl} and DISABLE_EMBEDDED_API is true.`,
    };
  }

  const state = getState();
  if (state.bootPromise) {
    return state.bootPromise;
  }

  state.bootPromise = (async (): Promise<EmbeddedApiResult> => {
    const apiDir = resolveApiDir();
    if (!apiDir) {
      return {
        ok: false,
        baseUrl: target.baseUrl,
        reason: 'apps/api directory was not found in deployment workspace.',
      };
    }

    const apiDistEntry = path.join(apiDir, 'dist', 'server.js');
    if (!existsSync(apiDistEntry)) {
      return {
        ok: false,
        baseUrl: target.baseUrl,
        reason: 'apps/api/dist/server.js is missing. Ensure monorepo API build ran.',
      };
    }

    const hasDbConfig = Boolean(process.env.DATABASE_URL?.trim()) || existsSync(path.join(apiDir, '.env'));
    if (!hasDbConfig) {
      return {
        ok: false,
        baseUrl: target.baseUrl,
        reason: 'DATABASE_URL is not configured in environment variables.',
      };
    }

    state.lastError = null;
    state.port = target.port;

    const child = spawn(process.execPath, [apiDistEntry], {
      cwd: apiDir,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: {
        ...process.env,
        NODE_ENV: 'production',
        API_PORT: String(target.port),
      },
    });
    state.child = child;
    if (!state.exitHookRegistered) {
      state.exitHookRegistered = true;
      process.once('exit', () => {
        if (state.child && state.child.exitCode === null) {
          state.child.kill('SIGTERM');
        }
      });
    }

    const errorChunks: string[] = [];
    const appendOutput = (chunk: Buffer, isErr: boolean) => {
      const text = chunk.toString('utf8');
      if (isErr) {
        process.stderr.write(text);
      } else {
        process.stdout.write(text);
      }
      errorChunks.push(text.trim());
      if (errorChunks.length > 15) {
        errorChunks.shift();
      }
    };

    child.stdout?.on('data', (chunk: Buffer) => appendOutput(chunk, false));
    child.stderr?.on('data', (chunk: Buffer) => appendOutput(chunk, true));
    child.once('exit', (code) => {
      state.lastError =
        errorChunks.filter(Boolean).slice(-4).join(' | ') || `API process exited with code ${code}`;
      state.child = null;
      state.bootPromise = null;
    });

    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        return {
          ok: false,
          baseUrl: target.baseUrl,
          reason: state.lastError || `API process exited with code ${child.exitCode}`,
        };
      }
      if (await isPortOpen(target.port)) {
        process.env.API_INTERNAL_URL = target.baseUrl;
        return { ok: true, baseUrl: target.baseUrl };
      }
      await new Promise((r) => setTimeout(r, 150));
    }

    return {
      ok: false,
      baseUrl: target.baseUrl,
      reason: 'Timed out waiting for embedded Express API to listen.',
    };
  })();

  const result = await state.bootPromise;
  if (!result.ok) {
    state.bootPromise = null;
  }
  return result;
}
