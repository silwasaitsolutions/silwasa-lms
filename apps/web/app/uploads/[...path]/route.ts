import type { NextRequest } from 'next/server';
import { proxyToApi } from '@/lib/inProcessApi';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type RouteContext = {
  params: Promise<{ path: string[] }>;
};

async function handleUpload(req: NextRequest, context: RouteContext): Promise<Response> {
  const { path: segments } = await context.params;
  const subPath = segments.map((segment) => encodeURIComponent(segment)).join('/');
  return proxyToApi(req, `/uploads/${subPath}`);
}

export const GET = handleUpload;
export const HEAD = handleUpload;
