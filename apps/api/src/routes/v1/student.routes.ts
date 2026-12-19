import { Router } from 'express';
import {
  createOrderSchema,
  initiatePaymentSchema,
  ordersQuerySchema,
  saveExamAnswerSchema,
  submitAssignmentSchema,
  updateLessonProgressSchema,
  updateStudentProfileSchema,
  validateCouponSchema,
  verifyPaymentSchema,
} from '@lms/shared';
import {
  enrollFreeCourseController,
  getStudentCoursePlayerController,
  listStudentCoursesController,
  updateStudentLessonProgressController,
} from '../../controllers/course.controller.js';
import {
  getExamAttemptStateController,
  getExamResultController,
  listStudentAttemptsController,
  saveExamAnswerController,
  startExamAttemptController,
  submitExamAttemptController,
} from '../../controllers/exam.controller.js';
import {
  createOrderController,
  getCheckoutQuoteController,
  getStudentOrderController,
  initiatePaymentController,
  listStudentOrdersController,
  recordClientFailureController,
  validateCouponController,
  verifyClientPaymentController,
} from '../../controllers/payment.controller.js';
import {
  claimCourseCertificateController,
  getStudentOverviewController,
  getStudentProfileController,
  listStudentAssignmentsController,
  listStudentCertificatesController,
  submitStudentAssignmentController,
  updateStudentProfileController,
} from '../../controllers/studentPortal.controller.js';
import {
  enrollFreeTestSeriesController,
  listStudentTestSeriesController,
} from '../../controllers/testSeries.controller.js';
import { authenticate, requireCsrf } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';

const router: Router = Router();

router.use(authenticate);
router.use(requireCsrf);

// Courses & Lesson Progress
router.get('/courses', listStudentCoursesController);
router.post('/courses/:courseId/enroll', enrollFreeCourseController);
router.get('/courses/:slug/learn', getStudentCoursePlayerController);
router.post(
  '/courses/:courseId/lessons/:lessonId/progress',
  validateRequest(updateLessonProgressSchema),
  updateStudentLessonProgressController,
);

// Test Series & Examination Engine
router.get('/test-series', listStudentTestSeriesController);
router.post('/test-series/:id/enroll', enrollFreeTestSeriesController);
router.get('/exams/attempts', listStudentAttemptsController);
router.post('/tests/:testId/start', startExamAttemptController);
router.get('/exams/attempts/:attemptId', getExamAttemptStateController);
router.patch(
  '/exams/attempts/:attemptId/answer',
  validateRequest(saveExamAnswerSchema),
  saveExamAnswerController,
);
router.post('/exams/attempts/:attemptId/submit', submitExamAttemptController);
router.get('/exams/attempts/:attemptId/result', getExamResultController);

// Checkout, Payments & Orders
router.get('/checkout/quote', getCheckoutQuoteController);
router.post(
  '/checkout/coupons/validate',
  validateRequest(validateCouponSchema),
  validateCouponController,
);
router.post('/checkout/orders', validateRequest(createOrderSchema), createOrderController);
router.post(
  '/checkout/orders/:orderId/initiate',
  validateRequest(initiatePaymentSchema),
  initiatePaymentController,
);
router.post(
  '/checkout/payments/:paymentId/verify',
  validateRequest(verifyPaymentSchema),
  verifyClientPaymentController,
);
router.post('/checkout/payments/:paymentId/fail', recordClientFailureController);
router.get('/orders', validateRequest(ordersQuerySchema, 'query'), listStudentOrdersController);
router.get('/orders/:orderId', getStudentOrderController);

// Student Dashboard Overview, Profile, Assignments & Certificates
router.get('/overview', getStudentOverviewController);
router.get('/profile', getStudentProfileController);
router.patch('/profile', validateRequest(updateStudentProfileSchema), updateStudentProfileController);
router.get('/assignments', listStudentAssignmentsController);
router.post(
  '/assignments/:assignmentId/submit',
  validateRequest(submitAssignmentSchema),
  submitStudentAssignmentController,
);
router.get('/certificates', listStudentCertificatesController);
router.post('/courses/:courseId/certificate', claimCourseCertificateController);

export default router;
