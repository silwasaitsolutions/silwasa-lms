import { Router } from 'express';
import { notificationsQuerySchema } from '@lms/shared';
import {
  listMyNotificationsController,
  markAllNotificationsReadController,
  markNotificationReadController,
} from '../../controllers/notification.controller.js';
import { authenticate, requireCsrf } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';

const router: Router = Router();

router.use(authenticate);
router.use(requireCsrf);

router.get('/', validateRequest(notificationsQuerySchema, 'query'), listMyNotificationsController);
router.patch('/:id/read', markNotificationReadController);
router.post('/read-all', markAllNotificationsReadController);

export default router;
