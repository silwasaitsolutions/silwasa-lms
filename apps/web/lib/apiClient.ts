import type { ApiResponse, PaginationMeta } from '@lms/shared';

export function isSameDomainApi(): boolean {
  if (process.env.API_INTERNAL_URL?.trim()) {
    return true;
  }
  const publicApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  const publicAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '');
  return (
    !publicApiUrl ||
    publicApiUrl.startsWith('/') ||
    Boolean(publicAppUrl && publicApiUrl.startsWith(`${publicAppUrl}/`))
  );
}

export function getApiBaseUrl(): string {
  const publicApiUrl = process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, '');
  const publicAppUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '');

  if (typeof window === 'undefined') {
    const internalUrl = process.env.API_INTERNAL_URL?.trim().replace(/\/+$/, '');
    if (internalUrl) {
      return internalUrl;
    }
    const isSameDomain =
      !publicApiUrl ||
      publicApiUrl.startsWith('/') ||
      (publicAppUrl && publicApiUrl.startsWith(`${publicAppUrl}/`));

    if (!isSameDomain && publicApiUrl && /^https?:\/\//i.test(publicApiUrl)) {
      return publicApiUrl;
    }

    const publicPort = process.env.PORT || '3000';
    let apiPort = process.env.API_PORT || '4000';
    if (apiPort === publicPort) {
      apiPort = String(Number(publicPort) + 1);
    }
    return `http://127.0.0.1:${apiPort}/api/v1`;
  }

  if (publicApiUrl) {
    // When frontend and API share the same origin, use a relative /api/v1 path so any domain/alias works cleanly.
    if (publicAppUrl && publicApiUrl.startsWith(`${publicAppUrl}/`)) {
      return publicApiUrl.slice(publicAppUrl.length);
    }
    return publicApiUrl;
  }

  if (process.env.NODE_ENV === 'production') {
    return '/api/v1';
  }

  return 'http://localhost:4000/api/v1';
}

export function getPublicApiBaseUrl(): string {
  const base = getApiBaseUrl();
  if (base.startsWith('/')) {
    if (typeof window !== 'undefined') {
      return `${window.location.origin}${base}`;
    }
    const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/+$/, '');
    if (appUrl) {
      return `${appUrl}${base}`;
    }
  }
  return base;
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiClientError';
    this.statusCode = statusCode;
    this.code = code;
  }
}

function readCookie(name: string): string | null {
  if (typeof document === 'undefined') return null;
  const parts = document.cookie ? document.cookie.split('; ') : [];
  for (const part of parts) {
    const eqIndex = part.indexOf('=');
    if (eqIndex === -1) continue;
    const key = part.slice(0, eqIndex);
    if (key === name) {
      return decodeURIComponent(part.slice(eqIndex + 1));
    }
  }
  return null;
}

let inFlightRefresh: Promise<boolean> | null = null;

async function attemptTokenRefresh(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!inFlightRefresh) {
    inFlightRefresh = fetch(`${getApiBaseUrl()}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        inFlightRefresh = null;
      });
  }
  return inFlightRefresh;
}

export async function apiRequestWithMeta<T>(
  path: string,
  init?: RequestInit & { cacheMode?: RequestCache; skipAuthRefresh?: boolean },
): Promise<{ data: T; meta?: PaginationMeta; message?: string }> {
  const method = (init?.method ?? 'GET').toUpperCase();
  const isMutating = method === 'POST' || method === 'PUT' || method === 'PATCH' || method === 'DELETE';
  const csrfToken = isMutating ? readCookie('lms_csrf_token') : null;
  const isFormData = typeof FormData !== 'undefined' && init?.body instanceof FormData;

  const url = `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
  const buildHeaders = (token: string | null) => ({
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { 'X-CSRF-Token': token } : {}),
    ...(init?.headers ?? {}),
  });

  const executeFetch = (token: string | null) =>
    fetch(url, {
      ...init,
      credentials: 'include',
      headers: buildHeaders(token),
      cache: init?.cacheMode ?? 'no-store',
    });

  let response = await executeFetch(csrfToken);

  if (
    response.status === 401 &&
    !init?.skipAuthRefresh &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/refresh')
  ) {
    const refreshed = await attemptTokenRefresh();
    if (refreshed) {
      const nextCsrf = isMutating ? readCookie('lms_csrf_token') : null;
      response = await executeFetch(nextCsrf);
    }
  }

  const rawText = await response.text();
  let payload: ApiResponse<T> | null = null;
  if (rawText) {
    try {
      payload = JSON.parse(rawText) as ApiResponse<T>;
    } catch {
      payload = null;
    }
  }

  if (!payload) {
    throw new ApiClientError(
      `API returned HTTP ${response.status}: ${rawText.slice(0, 140) || 'Empty response'}`,
      response.status,
      'INVALID_API_RESPONSE',
    );
  }

  if (!response.ok || !payload.success) {
    const errorMessage = payload.success ? 'Request failed' : payload.message;
    const errorCode = payload.success ? 'REQUEST_FAILED' : payload.code;
    throw new ApiClientError(errorMessage, response.status, errorCode);
  }

  return {
    data: payload.data,
    meta: payload.meta,
    message: payload.message,
  };
}

export async function apiRequest<T>(
  path: string,
  init?: RequestInit & { cacheMode?: RequestCache; skipAuthRefresh?: boolean },
): Promise<T> {
  const result = await apiRequestWithMeta<T>(path, init);
  return result.data;
}
