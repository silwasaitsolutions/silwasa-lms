import { Router } from 'express';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerStudentSchema,
  resendVerificationSchema,
  resetPasswordSchema,
  verifyEmailSchema,
} from '@lms/shared';
import {
  changePasswordController,
  forgotPasswordController,
  listSessionsController,
  loginController,
  logoutController,
  meController,
  refreshController,
  registerStudentController,
  resendVerificationController,
  resetPasswordController,
  revokeSessionController,
  verifyEmailController,
} from '../../controllers/auth.controller.js';
import { authenticate, requireCsrf } from '../../middleware/auth.js';
import { authRateLimiter } from '../../middleware/security.js';
import { validateRequest } from '../../middleware/validate.js';

const router: Router = Router();

/**
 * @openapi
 * /auth/register:
 *   post:
 *     summary: Register a new student account
 *     tags: [Auth]
 */
router.post(
  '/register',
  authRateLimiter,
  validateRequest(registerStudentSchema),
  registerStudentController,
);

router.post(
  '/verify-email',
  authRateLimiter,
  validateRequest(verifyEmailSchema),
  verifyEmailController,
);

router.post(
  '/resend-verification',
  authRateLimiter,
  validateRequest(resendVerificationSchema),
  resendVerificationController,
);

router.post('/login', authRateLimiter, validateRequest(loginSchema), loginController);
router.post('/refresh', refreshController);
router.post('/logout', logoutController);

router.post(
  '/forgot-password',
  authRateLimiter,
  validateRequest(forgotPasswordSchema),
  forgotPasswordController,
);

router.post(
  '/reset-password',
  authRateLimiter,
  validateRequest(resetPasswordSchema),
  resetPasswordController,
);

router.get('/me', authenticate, meController);
router.post(
  '/change-password',
  authenticate,
  requireCsrf,
  validateRequest(changePasswordSchema),
  changePasswordController,
);
router.get('/sessions', authenticate, listSessionsController);
router.delete('/sessions/:sessionId', authenticate, requireCsrf, revokeSessionController);

export default router;
