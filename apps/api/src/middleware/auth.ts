import type { NextFunction, Request, Response } from 'express';
import { ROLE_CODES, type AuthUser } from '@lms/shared';
import { AppError } from './errorHandler.js';
import { authRepository } from '../repositories/auth.repository.js';
import { mapAuthUser } from '../services/auth.service.js';
import { ACCESS_COOKIE_NAME, CSRF_COOKIE_NAME } from '../utils/cookies.js';
import { verifyAccessToken } from '../utils/jwt.js';

export type AuthContext = {
  user: AuthUser;
  sessionId: string;
};

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = req.cookies?.[ACCESS_COOKIE_NAME] as string | undefined;
    if (!token) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }

    let payload: ReturnType<typeof verifyAccessToken>;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError('Invalid or expired session token.', 401, 'UNAUTHORIZED');
    }

    const [session, user] = await Promise.all([
      authRepository.findSessionById(payload.sid),
      authRepository.findUserById(payload.sub),
    ]);

    if (!session || session.revokedAt !== null || session.expiresAt <= new Date()) {
      throw new AppError('Session has expired or been revoked.', 401, 'SESSION_REVOKED');
    }

    if (!user) {
      throw new AppError('Authenticated account no longer exists.', 401, 'UNAUTHORIZED');
    }

    if (user.status !== 'ACTIVE') {
      throw new AppError('Account is suspended or not verified.', 403, 'ACCOUNT_INACTIVE');
    }

    req.auth = {
      user: mapAuthUser(user),
      sessionId: session.id,
    };

    next();
  } catch (error) {
    next(error);
  }
}

export function requirePermission(...requiredPermissions: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
      return;
    }

    const { user } = req.auth;
    if (user.roles.includes(ROLE_CODES.SUPER_ADMIN)) {
      next();
      return;
    }

    const hasAll = requiredPermissions.every((perm) => user.permissions.includes(perm));
    if (!hasAll) {
      next(
        new AppError(
          'You do not have permission to perform this action.',
          403,
          'FORBIDDEN',
        ),
      );
      return;
    }

    next();
  };
}

export function requireRole(...allowedRoles: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      next(new AppError('Authentication required.', 401, 'UNAUTHORIZED'));
      return;
    }

    const hasRole = req.auth.user.roles.some((role) => allowedRoles.includes(role));
    if (!hasRole) {
      next(new AppError('Insufficient role access.', 403, 'FORBIDDEN'));
      return;
    }

    next();
  };
}

const MUTATING_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

export function requireCsrf(req: Request, _res: Response, next: NextFunction): void {
  if (!MUTATING_METHODS.has(req.method.toUpperCase())) {
    next();
    return;
  }

  const cookieToken = req.cookies?.[CSRF_COOKIE_NAME] as string | undefined;
  const headerToken = req.get('x-csrf-token');

  if (!cookieToken || !headerToken || cookieToken !== headerToken) {
    next(new AppError('Invalid or missing CSRF token.', 403, 'CSRF_INVALID'));
    return;
  }

  next();
}
