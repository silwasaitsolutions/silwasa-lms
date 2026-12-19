import { Router } from 'express';
import {
  contactSubmissionSchema,
  coursesQuerySchema,
  leaderboardQuerySchema,
  testSeriesQuerySchema,
  testsQuerySchema,
} from '@lms/shared';
import {
  getPublicPageBySlugController,
  getPublicSitemapUrlsController,
} from '../../controllers/cmsPage.controller.js';
import {
  getPublicCourseBySlugController,
  listPublicCoursesController,
} from '../../controllers/course.controller.js';
import { getPublicLeaderboardController } from '../../controllers/exam.controller.js';
import { listPublicPaymentGatewaysController } from '../../controllers/payment.controller.js';
import { verifyPublicCertificateController } from '../../controllers/studentPortal.controller.js';
import {
  getPublicSiteConfigController,
  submitContactFormController,
} from '../../controllers/siteConfig.controller.js';
import { listPublicCategoriesController } from '../../controllers/taxonomy.controller.js';
import {
  getPublicTestSeriesBySlugController,
  listPublicPracticeTestsController,
  listPublicTestSeriesController,
} from '../../controllers/testSeries.controller.js';
import { validateRequest } from '../../middleware/validate.js';

const router: Router = Router();

/**
 * @openapi
 * /public/site-config:
 *   get:
 *     summary: Fetch public website settings, navigation menus, and published homepage layout
 *     tags: [Public]
 */
router.get('/site-config', getPublicSiteConfigController);

router.get('/pages/:slug', getPublicPageBySlugController);
router.get('/sitemap-urls', getPublicSitemapUrlsController);
router.post('/contact', validateRequest(contactSubmissionSchema), submitContactFormController);

router.get('/categories', listPublicCategoriesController);
router.get('/courses', validateRequest(coursesQuerySchema, 'query'), listPublicCoursesController);
router.get('/courses/:slug', getPublicCourseBySlugController);

router.get(
  '/test-series',
  validateRequest(testSeriesQuerySchema, 'query'),
  listPublicTestSeriesController,
);
router.get('/test-series/:slug', getPublicTestSeriesBySlugController);
router.get(
  '/practice-tests',
  validateRequest(testsQuerySchema, 'query'),
  listPublicPracticeTestsController,
);
router.get(
  '/leaderboards',
  validateRequest(leaderboardQuerySchema, 'query'),
  getPublicLeaderboardController,
);
router.get('/payment-gateways', listPublicPaymentGatewaysController);
router.get('/certificates/verify/:certificateNumber', verifyPublicCertificateController);

export default router;
