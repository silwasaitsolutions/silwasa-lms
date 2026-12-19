import { Router } from 'express';
import { getHealthController } from '../../controllers/health.controller.js';

const router: Router = Router();

/**
 * @openapi
 * /health:
 *   get:
 *     summary: API and database health check
 *     tags:
 *       - System
 *     responses:
 *       200:
 *         description: Service and database are healthy
 *       503:
 *         description: Service degraded (database unavailable)
 */
router.get('/', getHealthController);

export default router;
