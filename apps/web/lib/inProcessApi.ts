import { existsSync } from 'node:fs';
import http from 'node:http';
import { createRequire } from 'node:module';
import net from 'node:net';
import path from 'node:path';
import type { NextRequest } from 'next/server';

export type InProcessApiResult = {
  ok: boolean;
  baseUrl: string;
  origin: string;
  reason?: string;
};

type InProcessApiState = {
  server: http.Server | null;
  baseUrl: string | null;
  origin: string | null;
  bootPromise: Promise<InProcessApiResult> | null;
};

const globalState = globalThis as typeof globalThis & {
  __lmsInProcessApiState?: InProcessApiState;
};

function getState(): InProcessApiState {
  if (!globalState.__lmsInProcessApiState) {
    globalState.__lmsInProcessApiState = {
      server: null,
      baseUrl: null,
      origin: null,
      bootPromise: null,
    };
  }
  return globalState.__lmsInProcessApiState;
}

function isPortOpen(port: number, host = '127.0.0.1'): Promise<boolean> {
  return new Promise((resolve) => {
    const socket = net.createConnection({ port, host });
    const done = (open: boolean) => {
      socket.destroy();
      resolve(open);
    };
    socket.setTimeout(250);
    socket.once('connect', () => done(true));
    socket.once('timeout', () => done(false));
    socket.once('error', () => done(false));
  });
}

function loadLocalEnvFallback(): void {
  if (process.env.DATABASE_URL?.trim()) {
    return;
  }
  const candidates = [
    path.resolve(process.cwd(), '../../apps/api/.env'),
    path.resolve(process.cwd(), '../../.env'),
    path.resolve(process.cwd(), 'apps/api/.env'),
    path.resolve(process.cwd(), '.env'),
  ];
  const envFile = candidates.find((file) => existsSync(file));
  if (!envFile) {
    return;
  }
  try {
    const require = createRequire(import.meta.url);
    const dotenv = require('dotenv') as { config?: (opts: { path: string }) => void };
    dotenv.config?.({ path: envFile });
  } catch {
    // Ignore if dotenv is unavailable; Hostinger injects env vars via process.env
  }
}

export async function ensureInProcessApi(): Promise<InProcessApiResult> {
  const internalUrl = process.env.API_INTERNAL_URL?.trim().replace(/\/+$/, '');
  if (internalUrl) {
    return {
      ok: true,
      baseUrl: internalUrl,
      origin: internalUrl.replace(/\/api\/v1\/?$/, ''),
    };
  }

  const state = getState();
  if (state.server && state.baseUrl && state.origin) {
    return {
      ok: true,
      baseUrl: state.baseUrl,
      origin: state.origin,
    };
  }

  // If a standalone API server is already running (e.g. `pnpm dev` on port 4000), reuse it.
  const externalPort = Number(process.env.API_PORT || '4000');
  const publicPort = Number(process.env.PORT || '3000');
  if (externalPort && externalPort !== publicPort && (await isPortOpen(externalPort))) {
    const origin = `http://127.0.0.1:${externalPort}`;
    return {
      ok: true,
      baseUrl: `${origin}/api/v1`,
      origin,
    };
  }

  if (state.bootPromise) {
    return state.bootPromise;
  }

  state.bootPromise = (async (): Promise<InProcessApiResult> => {
    try {
      loadLocalEnvFallback();
      const { createApp } = await import('@lms/api');
      const expressApp = createApp();
      const server = http.createServer(expressApp);

      await new Promise<void>((resolve, reject) => {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', () => {
          server.off('error', reject);
          resolve();
        });
      });

      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        throw new Error('In-process Express server failed to bind to a loopback port.');
      }

      const origin = `http://127.0.0.1:${addr.port}`;
      const baseUrl = `${origin}/api/v1`;
      state.server = server;
      state.origin = origin;
      state.baseUrl = baseUrl;
      process.env.API_INTERNAL_URL = baseUrl;

      return { ok: true, baseUrl, origin };
    } catch (error) {
      return {
        ok: false,
        baseUrl: '',
        origin: '',
        reason: error instanceof Error ? error.message : 'Unable to start in-process Express API.',
      };
    }
  })();

  const result = await state.bootPromise;
  if (!result.ok) {
    state.bootPromise = null;
  }
  return result;
}

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
]);

export async function proxyToApi(req: NextRequest, targetPath: string): Promise<Response> {
  const api = await ensureInProcessApi();
  if (!api.ok) {
    return Response.json(
      {
        success: false,
        code: 'API_UNAVAILABLE',
        message: api.reason || 'Express API service is unavailable.',
      },
      { status: 503 },
    );
  }

  const targetUrl = `${api.origin}${targetPath}${req.nextUrl.search}`;
  const forwardHeaders = new Headers();
  req.headers.forEach((value, key) => {
    if (!HOP_BY_HOP_HEADERS.has(key.toLowerCase())) {
      forwardHeaders.set(key, value);
    }
  });

  if (!forwardHeaders.has('x-forwarded-host') && req.headers.get('host')) {
    forwardHeaders.set('x-forwarded-host', req.headers.get('host') || '');
  }
  if (!forwardHeaders.has('x-forwarded-proto')) {
    forwardHeaders.set('x-forwarded-proto', req.nextUrl.protocol.replace(':', '') || 'https');
  }

  const method = req.method.toUpperCase();
  const hasBody = method !== 'GET' && method !== 'HEAD';
  const body = hasBody ? await req.arrayBuffer() : undefined;

  try {
    const upstreamRes = await fetch(targetUrl, {
      method,
      headers: forwardHeaders,
      body,
      redirect: 'manual',
    });

    const responseHeaders = new Headers();
    upstreamRes.headers.forEach((value, key) => {
      const lower = key.toLowerCase();
      if (
        !HOP_BY_HOP_HEADERS.has(lower) &&
        lower !== 'content-encoding' &&
        lower !== 'set-cookie'
      ) {
        responseHeaders.set(key, value);
      }
    });

    const getSetCookie = (upstreamRes.headers as Headers & { getSetCookie?: () => string[] })
      .getSetCookie;
    if (typeof getSetCookie === 'function') {
      for (const cookie of getSetCookie.call(upstreamRes.headers)) {
        responseHeaders.append('set-cookie', cookie);
      }
    } else {
      const singleCookie = upstreamRes.headers.get('set-cookie');
      if (singleCookie) {
        responseHeaders.append('set-cookie', singleCookie);
      }
    }

    return new Response(upstreamRes.body, {
      status: upstreamRes.status,
      statusText: upstreamRes.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    return Response.json(
      {
        success: false,
        code: 'API_PROXY_ERROR',
        message: error instanceof Error ? error.message : 'Unable to reach Express API.',
      },
      { status: 502 },
    );
  }
}
