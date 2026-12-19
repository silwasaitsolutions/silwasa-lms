import type { ApiResponse, PaginationMeta } from '@lms/shared';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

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
    inFlightRefresh = fetch(`${API_BASE_URL}/auth/refresh`, {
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

  const url = `${API_BASE_URL}${path.startsWith('/') ? path : `/${path}`}`;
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

  const payload = (await response.json()) as ApiResponse<T>;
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
