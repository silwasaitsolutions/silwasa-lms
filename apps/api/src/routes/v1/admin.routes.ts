import { Router } from 'express';
import multer from 'multer';
import {
  adminCreateUserSchema,
  adminPagesQuerySchema,
  adminUpdateUserSchema,
  adminUsersQuerySchema,
  assignTestQuestionsSchema,
  auditLogsQuerySchema,
  batchUpdateSettingsSchema,
  categoryQuerySchema,
  coursesQuerySchema,
  createAdminAssignmentSchema,
  createAnnouncementSchema,
  createCategorySchema,
  createCertificateTemplateSchema,
  createCouponSchema,
  createCourseLessonSchema,
  createCourseModuleSchema,
  createCourseSchema,
  createEmailTemplateSchema,
  createInstructorSchema,
  createLessonResourceSchema,
  createMenuSchema,
  createPageSchema,
  createQuestionSchema,
  createRefundSchema,
  createRoleSchema,
  createSubjectSchema,
  createTestSchema,
  createTestSectionSchema,
  createTestSeriesSchema,
  createTopicSchema,
  emailLogsQuerySchema,
  exportReportQuerySchema,
  externalVideoMediaSchema,
  gradeAssignmentSubmissionSchema,
  issueCertificateManualSchema,
  mediaQuerySchema,
  ordersQuerySchema,
  paginationQuerySchema,
  PERMISSIONS,
  questionQuerySchema,
  reorderIdsSchema,
  reportsQuerySchema,
  sendTestEmailSchema,
  testSeriesQuerySchema,
  testsQuerySchema,
  updateAdminAssignmentSchema,
  updateCategorySchema,
  updateCertificateTemplateSchema,
  updateCouponSchema,
  updateCourseLessonSchema,
  updateCourseModuleSchema,
  updateCourseSchema,
  updateEmailConfigSchema,
  updateEmailTemplateSchema,
  updateInstructorSchema,
  updateMediaSchema,
  updateMenuSchema,
  updatePageSchema,
  updatePaymentGatewaySchema,
  updateQuestionSchema,
  updateRoleSchema,
  updateSubjectSchema,
  updateTestSchema,
  updateTestSeriesSchema,
  updateTopicSchema,
} from '@lms/shared';
import {
  createRoleController,
  createUserController,
  deleteRoleController,
  deleteUserController,
  listPermissionsController,
  listRolesController,
  listUsersController,
  updateRoleController,
  updateUserController,
} from '../../controllers/adminUser.controller.js';
import {
  createMenuController,
  deleteMenuController,
  listMenusController,
  updateMenuController,
} from '../../controllers/cmsMenu.controller.js';
import {
  createAdminPageController,
  deleteAdminPageController,
  duplicateAdminPageController,
  getAdminPageController,
  listAdminPagesController,
  setHomepageController,
  updateAdminPageController,
} from '../../controllers/cmsPage.controller.js';
import {
  addLessonResourceController,
  createCourseController,
  createLessonController,
  createModuleController,
  deleteCourseController,
  deleteLessonController,
  deleteLessonResourceController,
  deleteModuleController,
  getAdminCourseController,
  listAdminCoursesController,
  reorderLessonsController,
  reorderModulesController,
  updateCourseController,
  updateLessonController,
  updateModuleController,
} from '../../controllers/course.controller.js';
import { getAdminDashboardOverviewController } from '../../controllers/dashboard.controller.js';
import {
  createEmailTemplateController,
  getAdminEmailConfigController,
  listEmailLogsController,
  listEmailTemplatesController,
  retryEmailLogController,
  saveAdminEmailConfigController,
  testAdminEmailConfigController,
  updateEmailTemplateController,
} from '../../controllers/email.controller.js';
import {
  deleteAdminNotificationController,
  listAdminNotificationsController,
  sendAdminAnnouncementController,
} from '../../controllers/notification.controller.js';
import {
  createAdminAssignmentController,
  createAdminCertificateTemplateController,
  deleteAdminAssignmentController,
  exportAdminReportController,
  getAdminAnalyticsReportController,
  gradeAssignmentSubmissionController,
  issueAdminCertificateController,
  listAdminAssignmentsController,
  listAdminCertificatesController,
  listAdminCertificateTemplatesController,
  listAssignmentSubmissionsController,
  listAuditLogsController,
  revokeAdminCertificateController,
  updateAdminAssignmentController,
  updateAdminCertificateTemplateController,
} from '../../controllers/phase9.controller.js';
import {
  createInstructorController,
  listInstructorsController,
  updateInstructorController,
} from '../../controllers/instructor.controller.js';
import {
  addExternalVideoController,
  deleteMediaController,
  listMediaController,
  replaceMediaController,
  updateMediaController,
  uploadMediaController,
} from '../../controllers/media.controller.js';
import {
  createAdminCouponController,
  deleteAdminCouponController,
  issueRefundController,
  listAdminCouponsController,
  listAdminGatewayConfigsController,
  listAdminOrdersController,
  reconcilePaymentController,
  updateAdminCouponController,
  updateAdminGatewayConfigController,
} from '../../controllers/payment.controller.js';
import {
  createQuestionController,
  deleteQuestionController,
  exportQuestionsCsvController,
  importQuestionsCsvController,
  listQuestionsController,
  updateQuestionController,
} from '../../controllers/question.controller.js';
import {
  batchUpdateSettingsController,
  listAdminSettingsController,
} from '../../controllers/settings.controller.js';
import {
  createCategoryController,
  createSubjectController,
  createTopicController,
  deleteCategoryController,
  deleteSubjectController,
  deleteTopicController,
  listAdminCategoriesController,
  listSubjectsController,
  reorderCategoriesController,
  updateCategoryController,
  updateSubjectController,
  updateTopicController,
} from '../../controllers/taxonomy.controller.js';
import {
  assignTestQuestionsController,
  createTestController,
  createTestSectionController,
  createTestSeriesController,
  deleteTestController,
  deleteTestSectionController,
  deleteTestSeriesController,
  getAdminTestController,
  getAdminTestSeriesController,
  listAdminTestsController,
  listAdminTestSeriesController,
  removeTestQuestionController,
  updateTestController,
  updateTestSeriesController,
} from '../../controllers/testSeries.controller.js';
import { authenticate, requireCsrf, requirePermission } from '../../middleware/auth.js';
import { validateRequest } from '../../middleware/validate.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 100 * 1024 * 1024,
  },
});

const router: Router = Router();

router.use(authenticate);
router.use(requireCsrf);

// Dashboard overview
router.get(
  '/dashboard/overview',
  requirePermission(PERMISSIONS.DASHBOARD_VIEW),
  getAdminDashboardOverviewController,
);

// Users & RBAC
router.get(
  '/users',
  requirePermission(PERMISSIONS.USERS_ROLES_MANAGE),
  validateRequest(adminUsersQuerySchema, 'query'),
  listUsersController,
);
router.post(
  '/users',
  requirePermission(PERMISSIONS.USERS_ROLES_MANAGE),
  validateRequest(adminCreateUserSchema),
  createUserController,
);
router.patch(
  '/users/:id',
  requirePermission(PERMISSIONS.USERS_ROLES_MANAGE),
  validateRequest(adminUpdateUserSchema),
  updateUserController,
);
router.delete(
  '/users/:id',
  requirePermission(PERMISSIONS.USERS_ROLES_MANAGE),
  deleteUserController,
);

router.get(
  '/permissions',
  requirePermission(PERMISSIONS.USERS_ROLES_MANAGE),
  listPermissionsController,
);
router.get('/roles', requirePermission(PERMISSIONS.USERS_ROLES_MANAGE), listRolesController);
router.post(
  '/roles',
  requirePermission(PERMISSIONS.USERS_ROLES_MANAGE),
  validateRequest(createRoleSchema),
  createRoleController,
);
router.patch(
  '/roles/:id',
  requirePermission(PERMISSIONS.USERS_ROLES_MANAGE),
  validateRequest(updateRoleSchema),
  updateRoleController,
);
router.delete(
  '/roles/:id',
  requirePermission(PERMISSIONS.USERS_ROLES_MANAGE),
  deleteRoleController,
);

// CMS Pages & Page Builder
router.get(
  '/pages',
  requirePermission(PERMISSIONS.CMS_PAGES_MANAGE),
  validateRequest(adminPagesQuerySchema, 'query'),
  listAdminPagesController,
);
router.post(
  '/pages',
  requirePermission(PERMISSIONS.CMS_PAGES_MANAGE),
  validateRequest(createPageSchema),
  createAdminPageController,
);
router.get(
  '/pages/:id',
  requirePermission(PERMISSIONS.CMS_PAGES_MANAGE),
  getAdminPageController,
);
router.patch(
  '/pages/:id',
  requirePermission(PERMISSIONS.CMS_PAGES_MANAGE),
  validateRequest(updatePageSchema),
  updateAdminPageController,
);
router.post(
  '/pages/:id/duplicate',
  requirePermission(PERMISSIONS.CMS_PAGES_MANAGE),
  duplicateAdminPageController,
);
router.post(
  '/pages/:id/set-homepage',
  requirePermission(PERMISSIONS.CMS_PAGES_MANAGE),
  setHomepageController,
);
router.delete(
  '/pages/:id',
  requirePermission(PERMISSIONS.CMS_PAGES_MANAGE),
  deleteAdminPageController,
);

// Menus & Navigation
router.get('/menus', requirePermission(PERMISSIONS.CMS_MENUS_MANAGE), listMenusController);
router.post(
  '/menus',
  requirePermission(PERMISSIONS.CMS_MENUS_MANAGE),
  validateRequest(createMenuSchema),
  createMenuController,
);
router.patch(
  '/menus/:id',
  requirePermission(PERMISSIONS.CMS_MENUS_MANAGE),
  validateRequest(updateMenuSchema),
  updateMenuController,
);
router.delete(
  '/menus/:id',
  requirePermission(PERMISSIONS.CMS_MENUS_MANAGE),
  deleteMenuController,
);

// Media Library
router.get(
  '/media',
  requirePermission(PERMISSIONS.CMS_MEDIA_MANAGE),
  validateRequest(mediaQuerySchema, 'query'),
  listMediaController,
);
router.post(
  '/media/upload',
  requirePermission(PERMISSIONS.CMS_MEDIA_MANAGE),
  upload.single('file'),
  uploadMediaController,
);
router.post(
  '/media/external-video',
  requirePermission(PERMISSIONS.CMS_MEDIA_MANAGE),
  validateRequest(externalVideoMediaSchema),
  addExternalVideoController,
);
router.patch(
  '/media/:id',
  requirePermission(PERMISSIONS.CMS_MEDIA_MANAGE),
  validateRequest(updateMediaSchema),
  updateMediaController,
);
router.post(
  '/media/:id/replace',
  requirePermission(PERMISSIONS.CMS_MEDIA_MANAGE),
  upload.single('file'),
  replaceMediaController,
);
router.delete(
  '/media/:id',
  requirePermission(PERMISSIONS.CMS_MEDIA_MANAGE),
  deleteMediaController,
);

// Website, Appearance & SEO Settings
router.get(
  '/settings',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  listAdminSettingsController,
);
router.put(
  '/settings',
  requirePermission(PERMISSIONS.SETTINGS_MANAGE),
  validateRequest(batchUpdateSettingsSchema),
  batchUpdateSettingsController,
);

// Categories, Subjects & Topics
router.get(
  '/categories',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(categoryQuerySchema, 'query'),
  listAdminCategoriesController,
);
router.post(
  '/categories',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(createCategorySchema),
  createCategoryController,
);
router.patch(
  '/categories/reorder',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(reorderIdsSchema),
  reorderCategoriesController,
);
router.patch(
  '/categories/:id',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(updateCategorySchema),
  updateCategoryController,
);
router.delete(
  '/categories/:id',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  deleteCategoryController,
);

router.get('/subjects', requirePermission(PERMISSIONS.CATEGORIES_MANAGE), listSubjectsController);
router.post(
  '/subjects',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(createSubjectSchema),
  createSubjectController,
);
router.patch(
  '/subjects/:id',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(updateSubjectSchema),
  updateSubjectController,
);
router.delete(
  '/subjects/:id',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  deleteSubjectController,
);

router.post(
  '/topics',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(createTopicSchema),
  createTopicController,
);
router.patch(
  '/topics/:id',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  validateRequest(updateTopicSchema),
  updateTopicController,
);
router.delete(
  '/topics/:id',
  requirePermission(PERMISSIONS.CATEGORIES_MANAGE),
  deleteTopicController,
);

// Instructors
router.get(
  '/instructors',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  listInstructorsController,
);
router.post(
  '/instructors',
  requirePermission(PERMISSIONS.USERS_ROLES_MANAGE),
  validateRequest(createInstructorSchema),
  createInstructorController,
);
router.patch(
  '/instructors/:id',
  requirePermission(PERMISSIONS.USERS_ROLES_MANAGE),
  validateRequest(updateInstructorSchema),
  updateInstructorController,
);

// Courses & Curriculum
router.get(
  '/courses',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(coursesQuerySchema, 'query'),
  listAdminCoursesController,
);
router.post(
  '/courses',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(createCourseSchema),
  createCourseController,
);
router.get(
  '/courses/:id',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  getAdminCourseController,
);
router.patch(
  '/courses/:id',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(updateCourseSchema),
  updateCourseController,
);
router.delete(
  '/courses/:id',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  deleteCourseController,
);

router.post(
  '/courses/:courseId/modules',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(createCourseModuleSchema),
  createModuleController,
);
router.patch(
  '/courses/:courseId/modules/reorder',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(reorderIdsSchema),
  reorderModulesController,
);
router.patch(
  '/modules/:moduleId',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(updateCourseModuleSchema),
  updateModuleController,
);
router.delete(
  '/modules/:moduleId',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  deleteModuleController,
);

router.post(
  '/modules/:moduleId/lessons',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(createCourseLessonSchema),
  createLessonController,
);
router.patch(
  '/modules/:moduleId/lessons/reorder',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(reorderIdsSchema),
  reorderLessonsController,
);
router.patch(
  '/lessons/:lessonId',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(updateCourseLessonSchema),
  updateLessonController,
);
router.delete(
  '/lessons/:lessonId',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  deleteLessonController,
);

router.post(
  '/lessons/:lessonId/resources',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(createLessonResourceSchema),
  addLessonResourceController,
);
router.delete(
  '/resources/:resourceId',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  deleteLessonResourceController,
);

// Question Bank
router.get(
  '/questions',
  requirePermission(PERMISSIONS.QUESTION_BANK_MANAGE),
  validateRequest(questionQuerySchema, 'query'),
  listQuestionsController,
);
router.post(
  '/questions',
  requirePermission(PERMISSIONS.QUESTION_BANK_MANAGE),
  validateRequest(createQuestionSchema),
  createQuestionController,
);
router.patch(
  '/questions/:id',
  requirePermission(PERMISSIONS.QUESTION_BANK_MANAGE),
  validateRequest(updateQuestionSchema),
  updateQuestionController,
);
router.delete(
  '/questions/:id',
  requirePermission(PERMISSIONS.QUESTION_BANK_MANAGE),
  deleteQuestionController,
);
router.post(
  '/questions/import-csv',
  requirePermission(PERMISSIONS.QUESTION_BANK_MANAGE),
  upload.single('file'),
  importQuestionsCsvController,
);
router.get(
  '/questions/export-csv',
  requirePermission(PERMISSIONS.QUESTION_BANK_MANAGE),
  exportQuestionsCsvController,
);

// Test Series & Tests
router.get(
  '/test-series',
  requirePermission(PERMISSIONS.TEST_SERIES_MANAGE),
  validateRequest(testSeriesQuerySchema, 'query'),
  listAdminTestSeriesController,
);
router.post(
  '/test-series',
  requirePermission(PERMISSIONS.TEST_SERIES_MANAGE),
  validateRequest(createTestSeriesSchema),
  createTestSeriesController,
);
router.get(
  '/test-series/:id',
  requirePermission(PERMISSIONS.TEST_SERIES_MANAGE),
  getAdminTestSeriesController,
);
router.patch(
  '/test-series/:id',
  requirePermission(PERMISSIONS.TEST_SERIES_MANAGE),
  validateRequest(updateTestSeriesSchema),
  updateTestSeriesController,
);
router.delete(
  '/test-series/:id',
  requirePermission(PERMISSIONS.TEST_SERIES_MANAGE),
  deleteTestSeriesController,
);

router.get(
  '/tests',
  requirePermission(PERMISSIONS.EXAMS_MANAGE),
  validateRequest(testsQuerySchema, 'query'),
  listAdminTestsController,
);
router.post(
  '/tests',
  requirePermission(PERMISSIONS.EXAMS_MANAGE),
  validateRequest(createTestSchema),
  createTestController,
);
router.get(
  '/tests/:id',
  requirePermission(PERMISSIONS.EXAMS_MANAGE),
  getAdminTestController,
);
router.patch(
  '/tests/:id',
  requirePermission(PERMISSIONS.EXAMS_MANAGE),
  validateRequest(updateTestSchema),
  updateTestController,
);
router.delete(
  '/tests/:id',
  requirePermission(PERMISSIONS.EXAMS_MANAGE),
  deleteTestController,
);
router.post(
  '/tests/:testId/sections',
  requirePermission(PERMISSIONS.EXAMS_MANAGE),
  validateRequest(createTestSectionSchema),
  createTestSectionController,
);
router.delete(
  '/test-sections/:sectionId',
  requirePermission(PERMISSIONS.EXAMS_MANAGE),
  deleteTestSectionController,
);
router.post(
  '/tests/:testId/questions',
  requirePermission(PERMISSIONS.EXAMS_MANAGE),
  validateRequest(assignTestQuestionsSchema),
  assignTestQuestionsController,
);
router.delete(
  '/tests/:testId/questions/:questionId',
  requirePermission(PERMISSIONS.EXAMS_MANAGE),
  removeTestQuestionController,
);

// Payment Gateways
router.get(
  '/payment-gateways',
  requirePermission(PERMISSIONS.PAYMENTS_MANAGE),
  listAdminGatewayConfigsController,
);
router.patch(
  '/payment-gateways/:provider',
  requirePermission(PERMISSIONS.PAYMENTS_MANAGE),
  validateRequest(updatePaymentGatewaySchema),
  updateAdminGatewayConfigController,
);

// Coupons
router.get(
  '/coupons',
  requirePermission(PERMISSIONS.COUPONS_MANAGE),
  validateRequest(paginationQuerySchema, 'query'),
  listAdminCouponsController,
);
router.post(
  '/coupons',
  requirePermission(PERMISSIONS.COUPONS_MANAGE),
  validateRequest(createCouponSchema),
  createAdminCouponController,
);
router.patch(
  '/coupons/:id',
  requirePermission(PERMISSIONS.COUPONS_MANAGE),
  validateRequest(updateCouponSchema),
  updateAdminCouponController,
);
router.delete(
  '/coupons/:id',
  requirePermission(PERMISSIONS.COUPONS_MANAGE),
  deleteAdminCouponController,
);

// Orders, Refunds & Payment Reconciliation
router.get(
  '/orders',
  requirePermission(PERMISSIONS.ORDERS_MANAGE),
  validateRequest(ordersQuerySchema, 'query'),
  listAdminOrdersController,
);
router.post(
  '/payments/:paymentId/refund',
  requirePermission(PERMISSIONS.PAYMENTS_MANAGE),
  validateRequest(createRefundSchema),
  issueRefundController,
);
router.post(
  '/payments/:paymentId/reconcile',
  requirePermission(PERMISSIONS.PAYMENTS_MANAGE),
  reconcilePaymentController,
);

// SMTP Configuration, Email Templates & Email Logs
router.get(
  '/email-config',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  getAdminEmailConfigController,
);
router.put(
  '/email-config',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  validateRequest(updateEmailConfigSchema),
  saveAdminEmailConfigController,
);
router.post(
  '/email-config/test',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  validateRequest(sendTestEmailSchema),
  testAdminEmailConfigController,
);
router.get(
  '/email-templates',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  listEmailTemplatesController,
);
router.post(
  '/email-templates',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  validateRequest(createEmailTemplateSchema),
  createEmailTemplateController,
);
router.patch(
  '/email-templates/:id',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  validateRequest(updateEmailTemplateSchema),
  updateEmailTemplateController,
);
router.get(
  '/email-logs',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  validateRequest(emailLogsQuerySchema, 'query'),
  listEmailLogsController,
);
router.post(
  '/email-logs/:id/retry',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  retryEmailLogController,
);

// Admin Notifications & Student Announcements
router.get(
  '/notifications',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  validateRequest(paginationQuerySchema, 'query'),
  listAdminNotificationsController,
);
router.post(
  '/notifications',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  validateRequest(createAnnouncementSchema),
  sendAdminAnnouncementController,
);
router.delete(
  '/notifications/:id',
  requirePermission(PERMISSIONS.EMAIL_MANAGE),
  deleteAdminNotificationController,
);

// Phase 9: Reports & Analytics + CSV/Excel/PDF Export
router.get(
  '/reports',
  requirePermission(PERMISSIONS.REPORTS_VIEW),
  validateRequest(reportsQuerySchema, 'query'),
  getAdminAnalyticsReportController,
);
router.get(
  '/reports/export',
  requirePermission(PERMISSIONS.REPORTS_VIEW),
  validateRequest(exportReportQuerySchema, 'query'),
  exportAdminReportController,
);

// Audit Logs
router.get(
  '/audit-logs',
  requirePermission(PERMISSIONS.AUDIT_LOGS_VIEW),
  validateRequest(auditLogsQuerySchema, 'query'),
  listAuditLogsController,
);

// Assignments Management & Grading (scoped for Instructor role)
router.get(
  '/assignments',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  listAdminAssignmentsController,
);
router.post(
  '/assignments',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(createAdminAssignmentSchema),
  createAdminAssignmentController,
);
router.patch(
  '/assignments/:id',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(updateAdminAssignmentSchema),
  updateAdminAssignmentController,
);
router.delete(
  '/assignments/:id',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  deleteAdminAssignmentController,
);
router.get(
  '/assignments/:id/submissions',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  listAssignmentSubmissionsController,
);
router.patch(
  '/assignments/submissions/:submissionId/grade',
  requirePermission(PERMISSIONS.COURSES_MANAGE),
  validateRequest(gradeAssignmentSubmissionSchema),
  gradeAssignmentSubmissionController,
);

// Certificates & Templates Management
router.get(
  '/certificates/templates',
  requirePermission(PERMISSIONS.CERTIFICATES_MANAGE),
  listAdminCertificateTemplatesController,
);
router.post(
  '/certificates/templates',
  requirePermission(PERMISSIONS.CERTIFICATES_MANAGE),
  validateRequest(createCertificateTemplateSchema),
  createAdminCertificateTemplateController,
);
router.patch(
  '/certificates/templates/:id',
  requirePermission(PERMISSIONS.CERTIFICATES_MANAGE),
  validateRequest(updateCertificateTemplateSchema),
  updateAdminCertificateTemplateController,
);
router.get(
  '/certificates',
  requirePermission(PERMISSIONS.CERTIFICATES_MANAGE),
  validateRequest(paginationQuerySchema, 'query'),
  listAdminCertificatesController,
);
router.post(
  '/certificates/issue',
  requirePermission(PERMISSIONS.CERTIFICATES_MANAGE),
  validateRequest(issueCertificateManualSchema),
  issueAdminCertificateController,
);
router.delete(
  '/certificates/:id',
  requirePermission(PERMISSIONS.CERTIFICATES_MANAGE),
  revokeAdminCertificateController,
);

export default router;
