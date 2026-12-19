import type { NextFunction, Request, Response } from 'express';
import { authService } from '../services/auth.service.js';
import { extractRequestContext } from '../services/audit.service.js';
import { sendSuccess } from '../utils/apiResponse.js';
import {
  clearAuthCookies,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
} from '../utils/cookies.js';
import { AppError } from '../middleware/errorHandler.js';

export async function registerStudentController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await authService.registerStudent(req.body, extractRequestContext(req));
    sendSuccess(res, result, {
      statusCode: 201,
      message: 'Registration successful. Please verify your email address before logging in.',
    });
  } catch (error) {
    next(error);
  }
}

export async function verifyEmailController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await authService.verifyEmail(req.body, extractRequestContext(req));
    sendSuccess(res, result, {
      message: 'Email verified successfully. You can now log in.',
    });
  } catch (error) {
    next(error);
  }
}

export async function resendVerificationController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.resendVerification(req.body.email, extractRequestContext(req));
    sendSuccess(
      res,
      { sent: true },
      {
        message: 'If your account exists and is pending verification, a verification link has been sent.',
      },
    );
  } catch (error) {
    next(error);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const result = await authService.login(req.body, extractRequestContext(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, { user: result.user }, { message: 'Login successful.' });
  } catch (error) {
    next(error);
  }
}

export async function refreshController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!rawRefreshToken) {
      clearAuthCookies(res);
      throw new AppError('Refresh token missing.', 401, 'UNAUTHORIZED');
    }

    const result = await authService.refreshSession(rawRefreshToken, extractRequestContext(req));
    setAuthCookies(res, result.accessToken, result.refreshToken);
    sendSuccess(res, { user: result.user });
  } catch (error) {
    if (error instanceof AppError && error.statusCode === 401) {
      clearAuthCookies(res);
    }
    next(error);
  }
}

export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await authService.logout(req.auth?.sessionId, rawRefreshToken, extractRequestContext(req));
    clearAuthCookies(res);
    sendSuccess(res, { loggedOut: true }, { message: 'Logged out successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function meController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }
    sendSuccess(res, { user: req.auth.user });
  } catch (error) {
    next(error);
  }
}

export async function forgotPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.requestPasswordReset(req.body.email, extractRequestContext(req));
    sendSuccess(
      res,
      { requested: true },
      {
        message: 'If an active account matches that email, a password reset link has been sent.',
      },
    );
  } catch (error) {
    next(error);
  }
}

export async function resetPasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    await authService.resetPassword(req.body, extractRequestContext(req));
    clearAuthCookies(res);
    sendSuccess(
      res,
      { reset: true },
      { message: 'Password has been reset successfully. Please log in.' },
    );
  } catch (error) {
    next(error);
  }
}

export async function changePasswordController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }
    await authService.changePassword(
      req.auth.user.id,
      req.auth.sessionId,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, { changed: true }, { message: 'Password updated successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function listSessionsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }
    const sessions = await authService.listUserSessions(req.auth.user.id, req.auth.sessionId);
    sendSuccess(res, sessions);
  } catch (error) {
    next(error);
  }
}

export async function revokeSessionController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) {
      throw new AppError('Authentication required.', 401, 'UNAUTHORIZED');
    }
    const sessionId = String(req.params.sessionId ?? '');
    await authService.revokeUserSession(req.auth.user.id, sessionId, extractRequestContext(req));
    sendSuccess(res, { revoked: true }, { message: 'Session revoked.' });
  } catch (error) {
    next(error);
  }
}
