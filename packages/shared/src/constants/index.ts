export const ROLE_CODES = {
  SUPER_ADMIN: 'SUPER_ADMIN',
  ADMIN: 'ADMIN',
  INSTRUCTOR: 'INSTRUCTOR',
  STUDENT: 'STUDENT',
  SUPPORT_STAFF: 'SUPPORT_STAFF',
} as const;

export type RoleCode = (typeof ROLE_CODES)[keyof typeof ROLE_CODES];

export const PERMISSIONS = {
  DASHBOARD_VIEW: 'dashboard:view',
  CMS_PAGES_MANAGE: 'cms:pages:manage',
  CMS_MENUS_MANAGE: 'cms:menus:manage',
  CMS_MEDIA_MANAGE: 'cms:media:manage',
  COURSES_MANAGE: 'courses:manage',
  TEST_SERIES_MANAGE: 'test_series:manage',
  QUESTION_BANK_MANAGE: 'question_bank:manage',
  CATEGORIES_MANAGE: 'categories:manage',
  STUDENTS_MANAGE: 'students:manage',
  ENROLLMENTS_MANAGE: 'enrollments:manage',
  EXAMS_MANAGE: 'exams:manage',
  ORDERS_MANAGE: 'orders:manage',
  PAYMENTS_MANAGE: 'payments:manage',
  COUPONS_MANAGE: 'coupons:manage',
  CERTIFICATES_MANAGE: 'certificates:manage',
  EMAIL_MANAGE: 'email:manage',
  SETTINGS_MANAGE: 'settings:manage',
  USERS_ROLES_MANAGE: 'users_roles:manage',
  REPORTS_VIEW: 'reports:view',
  AUDIT_LOGS_VIEW: 'audit_logs:view',
} as const;

export type PermissionCode = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];

export const PAGINATION_DEFAULTS = {
  PAGE: 1,
  LIMIT: 20,
  MAX_LIMIT: 100,
} as const;

export const SETTING_GROUPS = {
  GENERAL: 'general',
  APPEARANCE: 'appearance',
  SEO: 'seo',
  SYSTEM: 'system',
  INTEGRATIONS: 'integrations',
} as const;

export type SettingGroup = (typeof SETTING_GROUPS)[keyof typeof SETTING_GROUPS];
