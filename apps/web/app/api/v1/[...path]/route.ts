import type { NextRequest } from 'next/server';
import { ensureEmbeddedApiRunning } from '@/lib/embeddedApi';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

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

async function proxyRequest(req: NextRequest, context: RouteContext): Promise<Response> {
  const apiStatus = await ensureEmbeddedApiRunning();
  if (!apiStatus.ok) {
    return Response.json(
      {
        success: false,
        code: 'API_UNAVAILABLE',
        message: apiStatus.reason || 'Express API service is unavailable.',
      },
      { status: 503 },
    );
  }

  const { path: segments } = await context.params;
  const subPath = segments.map((s) => encodeURIComponent(s)).join('/');
  const targetUrl = `${apiStatus.baseUrl}/${subPath}${req.nextUrl.search}`;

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

export const GET = proxyRequest;
export const POST = proxyRequest;
export const PUT = proxyRequest;
export const PATCH = proxyRequest;
export const DELETE = proxyRequest;
export const OPTIONS = proxyRequest;
export const HEAD = proxyRequest;
