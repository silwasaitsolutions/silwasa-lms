import type { NextRequest } from 'next/server';
import { proxyToApi } from '@/lib/inProcessApi';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function handleApi(req: NextRequest, context: RouteContext): Promise<Response> {
  const { path: segments } = await context.params;
  const subPath = segments.map((segment) => encodeURIComponent(segment)).join('/');
  return proxyToApi(req, `/api/v1/${subPath}`);
}

export const GET = handleApi;
export const POST = handleApi;
export const PUT = handleApi;
export const PATCH = handleApi;
export const DELETE = handleApi;
export const OPTIONS = handleApi;
export const HEAD = handleApi;
