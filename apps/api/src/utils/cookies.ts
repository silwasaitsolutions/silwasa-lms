import type { CookieOptions, Response } from 'express';
import { env } from '../config/env.js';
import { generateRandomToken } from './crypto.js';
import { ACCESS_TOKEN_TTL_SECONDS, REFRESH_TOKEN_TTL_SECONDS } from './jwt.js';

export const ACCESS_COOKIE_NAME = 'lms_access_token';
export const REFRESH_COOKIE_NAME = 'lms_refresh_token';
export const CSRF_COOKIE_NAME = 'lms_csrf_token';

const isProduction = env.NODE_ENV === 'production';

function baseCookieOptions(): CookieOptions {
  return {
    sameSite: 'lax',
    secure: isProduction,
    path: '/',
  };
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string,
): string {
  const csrfToken = generateRandomToken(24);

  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...baseCookieOptions(),
    httpOnly: true,
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  });

  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseCookieOptions(),
    httpOnly: true,
    path: '/api/v1/auth',
    maxAge: REFRESH_TOKEN_TTL_SECONDS * 1000,
  });

  res.cookie(CSRF_COOKIE_NAME, csrfToken, {
    ...baseCookieOptions(),
    httpOnly: false,
    maxAge: REFRESH_TOKEN_TTL_SECONDS * 1000,
  });

  return csrfToken;
}

export function clearAuthCookies(res: Response): void {
  res.clearCookie(ACCESS_COOKIE_NAME, { ...baseCookieOptions(), httpOnly: true });
  res.clearCookie(REFRESH_COOKIE_NAME, {
    ...baseCookieOptions(),
    httpOnly: true,
    path: '/api/v1/auth',
  });
  res.clearCookie(CSRF_COOKIE_NAME, { ...baseCookieOptions(), httpOnly: false });
}
