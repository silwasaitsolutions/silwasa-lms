import { z } from 'zod';
import { PAGINATION_DEFAULTS } from '../constants/index.js';

export const passwordPolicySchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be at most 128 characters')
  .regex(/[A-Z]/, 'Password must include at least one uppercase letter')
  .regex(/[a-z]/, 'Password must include at least one lowercase letter')
  .regex(/[0-9]/, 'Password must include at least one number');

export const registerStudentSchema = z
  .object({
    fullName: z.string().trim().min(2, 'Full name is required').max(150),
    email: z.string().trim().toLowerCase().email('Enter a valid email address').max(191),
    phone: z
      .string()
      .trim()
      .regex(/^[0-9+\-\s()]{7,20}$/, 'Enter a valid phone number'),
    password: passwordPolicySchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
    classGrade: z.string().trim().min(1, 'Class / Grade is required').max(80),
    academicSession: z.string().trim().min(1, 'Academic session is required').max(80),
    board: z.string().trim().min(1, 'Board is required').max(120),
    schoolName: z.string().trim().max(191).optional().or(z.literal('')),
    city: z.string().trim().max(100).optional().or(z.literal('')),
    state: z.string().trim().max(100).optional().or(z.literal('')),
    termsAccepted: z.literal(true, {
      errorMap: () => ({ message: 'You must accept the terms and conditions' }),
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required').max(128),
});

export const verifyEmailSchema = z.union([
  z.object({
    token: z.string().trim().min(16, 'Invalid verification token').max(256),
  }),
  z.object({
    email: z.string().trim().toLowerCase().email(),
    otp: z.string().trim().regex(/^\d{6}$/, 'OTP must be 6 digits'),
  }),
]);

export const resendVerificationSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});

export const resetPasswordSchema = z
  .object({
    token: z.string().trim().min(16, 'Invalid reset token').max(256),
    password: passwordPolicySchema,
    confirmPassword: z.string().min(1, 'Please confirm your password'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, 'Current password is required'),
    newPassword: passwordPolicySchema,
    confirmPassword: z.string().min(1, 'Please confirm your new password'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(PAGINATION_DEFAULTS.PAGE),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(PAGINATION_DEFAULTS.MAX_LIMIT)
    .default(PAGINATION_DEFAULTS.LIMIT),
  search: z.string().trim().max(200).optional(),
  sortBy: z.string().trim().max(64).optional(),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export const adminUsersQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED']).optional(),
  roleCode: z.string().trim().max(60).optional(),
});

export const adminCreateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(150),
  email: z.string().trim().toLowerCase().email().max(191),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{7,20}$/, 'Enter a valid phone number')
    .optional()
    .or(z.literal('')),
  password: passwordPolicySchema,
  status: z.enum(['PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED']).default('ACTIVE'),
  roleIds: z.array(z.string().min(1)).min(1, 'Select at least one role'),
});

export const adminUpdateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(150).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{7,20}$/, 'Enter a valid phone number')
    .nullable()
    .optional()
    .or(z.literal('')),
  status: z.enum(['PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'DEACTIVATED']).optional(),
  roleIds: z.array(z.string().min(1)).min(1, 'Select at least one role').optional(),
});

export const createRoleSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_]{2,50}$/, 'Role code must contain only uppercase letters, numbers, and underscores'),
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(255).optional().or(z.literal('')),
  permissionCodes: z.array(z.string().min(1)).default([]),
});

export const updateRoleSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  description: z.string().trim().max(255).nullable().optional(),
  permissionCodes: z.array(z.string().min(1)).optional(),
});

export const pageBlockTypeSchema = z.enum([
  'hero',
  'heading',
  'rich_text',
  'image',
  'gallery',
  'video',
  'buttons',
  'features',
  'statistics',
  'testimonials',
  'course_listings',
  'test_series_listings',
  'pricing_tables',
  'faq',
  'contact_form',
  'cta',
  'custom_html',
]);

export const pageSectionBlockSchema = z.object({
  id: z.string().min(1),
  type: pageBlockTypeSchema,
  title: z.string().max(200).optional(),
  isEnabled: z.boolean().default(true),
  displayOrder: z.number().int().min(0),
  config: z.record(z.unknown()).default({}),
});

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Slug must contain lowercase letters, numbers, and hyphens')
  .min(1)
  .max(191);

export const adminPagesQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).optional(),
});

export const createPageSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  slug: slugSchema,
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).default('DRAFT'),
  scheduledAt: z.string().datetime().nullable().optional(),
  seoTitle: z.string().trim().max(191).nullable().optional(),
  metaDescription: z.string().trim().max(320).nullable().optional(),
  metaKeywords: z.string().trim().max(300).nullable().optional(),
  canonicalUrl: z.string().trim().max(500).nullable().optional(),
  ogTitle: z.string().trim().max(191).nullable().optional(),
  ogDescription: z.string().trim().max(320).nullable().optional(),
  ogImage: z.string().trim().max(500).nullable().optional(),
  robotsIndex: z.boolean().default(true),
  robotsFollow: z.boolean().default(true),
  customCss: z.string().max(20000).nullable().optional(),
  sections: z.array(pageSectionBlockSchema).default([]),
});

export const updatePageSchema = createPageSchema.partial();

export type MenuItemInput = {
  id?: string;
  label: string;
  url: string;
  target?: '_self' | '_blank';
  isMegaMenu?: boolean;
  displayOrder: number;
  children?: MenuItemInput[];
};

export const menuItemInputSchema: z.ZodType<MenuItemInput> = z.lazy(() =>
  z.object({
    id: z.string().optional(),
    label: z.string().trim().min(1, 'Label is required').max(120),
    url: z.string().trim().min(1, 'URL is required').max(500),
    target: z.enum(['_self', '_blank']).default('_self'),
    isMegaMenu: z.boolean().default(false),
    displayOrder: z.number().int().min(0),
    children: z.array(menuItemInputSchema).optional().default([]),
  }),
);

export const createMenuSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slugSchema,
  location: z.enum(['HEADER', 'FOOTER', 'SIDEBAR']),
  isActive: z.boolean().default(true),
  items: z.array(menuItemInputSchema).default([]),
});

export const updateMenuSchema = createMenuSchema.partial();

export const mediaQuerySchema = paginationQuerySchema.extend({
  mediaType: z.enum(['IMAGE', 'PDF', 'VIDEO', 'DOCUMENT', 'OTHER']).optional(),
});

export const updateMediaSchema = z.object({
  originalName: z.string().trim().min(1).max(255).optional(),
  altText: z.string().trim().max(255).nullable().optional(),
});

export const externalVideoMediaSchema = z.object({
  title: z.string().trim().min(1).max(255),
  url: z.string().trim().url('Enter a valid video URL').max(500),
  altText: z.string().trim().max(255).optional(),
});

export const siteSettingsUpdateSchema = z.object({
  key: z.string().min(1).max(150),
  group: z.enum(['general', 'appearance', 'seo', 'system', 'integrations']),
  value: z.unknown(),
  isPublic: z.boolean().default(false),
});

export const batchUpdateSettingsSchema = z.object({
  settings: z.array(siteSettingsUpdateSchema).min(1).max(100),
});

export const contactSubmissionSchema = z.object({
  name: z.string().trim().min(2, 'Name is required').max(120),
  email: z.string().trim().email('Valid email is required').max(191),
  subject: z.string().trim().min(2, 'Subject is required').max(200),
  message: z.string().trim().min(10, 'Message must be at least 10 characters').max(2000),
});

// =============================================================================
// PHASE 4: CATEGORIES, SUBJECTS, TOPICS, INSTRUCTORS, COURSES & PROGRESS
// =============================================================================

export const categoryQuerySchema = z.object({
  targetType: z.enum(['COURSE', 'TEST_SERIES', 'BLOG', 'RESOURCE']).optional(),
  includeInactive: z.coerce.boolean().default(false),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: slugSchema,
  targetType: z.enum(['COURSE', 'TEST_SERIES', 'BLOG', 'RESOURCE']),
  description: z.string().trim().max(2000).nullable().optional(),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  icon: z.string().trim().max(100).nullable().optional(),
  parentId: z.string().nullable().optional(),
  displayOrder: z.number().int().min(0).default(0),
  isActive: z.boolean().default(true),
  seoTitle: z.string().trim().max(191).nullable().optional(),
  metaDescription: z.string().trim().max(320).nullable().optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export const createSubjectSchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: slugSchema,
  description: z.string().trim().max(2000).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateSubjectSchema = createSubjectSchema.partial();

export const createTopicSchema = z.object({
  subjectId: z.string().min(1),
  name: z.string().trim().min(2).max(150),
  slug: slugSchema,
  description: z.string().trim().max(2000).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateTopicSchema = createTopicSchema.partial();

export const createInstructorSchema = z.object({
  userId: z.string().min(1).optional(),
  fullName: z.string().trim().min(2).max(150).optional(),
  email: z.string().trim().toLowerCase().email().max(191).optional(),
  password: passwordPolicySchema.optional(),
  headline: z.string().trim().max(191).nullable().optional(),
  bio: z.string().trim().max(5000).nullable().optional(),
  socialLinks: z.record(z.string()).nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateInstructorSchema = z.object({
  headline: z.string().trim().max(191).nullable().optional(),
  bio: z.string().trim().max(5000).nullable().optional(),
  socialLinks: z.record(z.string()).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const coursesQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).optional(),
  categoryId: z.string().optional(),
  categorySlug: z.string().optional(),
  pricingType: z.enum(['FREE', 'PAID']).optional(),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL_LEVELS']).optional(),
});

export const createCourseSchema = z
  .object({
    title: z.string().trim().min(2, 'Course title is required').max(200),
    slug: slugSchema,
    shortDescription: z.string().trim().max(1000).nullable().optional(),
    fullDescription: z.string().max(100000).nullable().optional(),
    featuredImageUrl: z.string().trim().max(500).nullable().optional(),
    thumbnailUrl: z.string().trim().max(500).nullable().optional(),
    previewVideoUrl: z.string().trim().max(500).nullable().optional(),
    instructorId: z.string().nullable().optional(),
    categoryId: z.string().nullable().optional(),
    subcategoryId: z.string().nullable().optional(),
    classGrade: z.string().trim().max(80).nullable().optional(),
    academicSession: z.string().trim().max(80).nullable().optional(),
    language: z.string().trim().min(1).max(60).default('English'),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL_LEVELS']).default('ALL_LEVELS'),
    durationText: z.string().trim().max(80).nullable().optional(),
    validityDays: z.number().int().min(1).max(3650).nullable().optional(),
    requirements: z.array(z.string().trim().min(1)).default([]),
    learningOutcomes: z.array(z.string().trim().min(1)).default([]),
    whatStudentsWillLearn: z.array(z.string().trim().min(1)).default([]),
    syllabus: z
      .array(z.object({ title: z.string().trim().min(1), summary: z.string().trim().default('') }))
      .default([]),
    faqs: z
      .array(z.object({ question: z.string().trim().min(1), answer: z.string().trim().min(1) }))
      .default([]),
    tags: z.array(z.string().trim().min(1)).default([]),
    pricingType: z.enum(['FREE', 'PAID']).default('FREE'),
    regularPrice: z.coerce.number().min(0).default(0),
    salePrice: z.coerce.number().min(0).nullable().optional(),
    discountPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
    taxPercentage: z.coerce.number().min(0).max(100).default(0),
    currency: z.string().trim().min(3).max(10).default('INR'),
    certificateEnabled: z.boolean().default(false),
    seoTitle: z.string().trim().max(191).nullable().optional(),
    metaDescription: z.string().trim().max(320).nullable().optional(),
    metaKeywords: z.string().trim().max(300).nullable().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).default('DRAFT'),
  })
  .refine(
    (data) =>
      data.pricingType === 'FREE' ||
      data.salePrice === null ||
      data.salePrice === undefined ||
      data.salePrice <= data.regularPrice,
    {
      message: 'Sale price cannot exceed regular price',
      path: ['salePrice'],
    },
  );

export const updateCourseSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  slug: slugSchema.optional(),
  shortDescription: z.string().trim().max(1000).nullable().optional(),
  fullDescription: z.string().max(100000).nullable().optional(),
  featuredImageUrl: z.string().trim().max(500).nullable().optional(),
  thumbnailUrl: z.string().trim().max(500).nullable().optional(),
  previewVideoUrl: z.string().trim().max(500).nullable().optional(),
  instructorId: z.string().nullable().optional(),
  categoryId: z.string().nullable().optional(),
  subcategoryId: z.string().nullable().optional(),
  classGrade: z.string().trim().max(80).nullable().optional(),
  academicSession: z.string().trim().max(80).nullable().optional(),
  language: z.string().trim().min(1).max(60).optional(),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL_LEVELS']).optional(),
  durationText: z.string().trim().max(80).nullable().optional(),
  validityDays: z.number().int().min(1).max(3650).nullable().optional(),
  requirements: z.array(z.string().trim().min(1)).optional(),
  learningOutcomes: z.array(z.string().trim().min(1)).optional(),
  whatStudentsWillLearn: z.array(z.string().trim().min(1)).optional(),
  syllabus: z
    .array(z.object({ title: z.string().trim().min(1), summary: z.string().trim().default('') }))
    .optional(),
  faqs: z
    .array(z.object({ question: z.string().trim().min(1), answer: z.string().trim().min(1) }))
    .optional(),
  tags: z.array(z.string().trim().min(1)).optional(),
  pricingType: z.enum(['FREE', 'PAID']).optional(),
  regularPrice: z.coerce.number().min(0).optional(),
  salePrice: z.coerce.number().min(0).nullable().optional(),
  discountPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
  taxPercentage: z.coerce.number().min(0).max(100).optional(),
  currency: z.string().trim().min(3).max(10).optional(),
  certificateEnabled: z.boolean().optional(),
  seoTitle: z.string().trim().max(191).nullable().optional(),
  metaDescription: z.string().trim().max(320).nullable().optional(),
  metaKeywords: z.string().trim().max(300).nullable().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).optional(),
});

export const createCourseModuleSchema = z.object({
  title: z.string().trim().min(1, 'Module title is required').max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  displayOrder: z.number().int().min(0).optional(),
});

export const updateCourseModuleSchema = createCourseModuleSchema.partial();

export const reorderIdsSchema = z.object({
  orderedIds: z.array(z.string().min(1)).min(1),
});

export const createCourseLessonSchema = z.object({
  title: z.string().trim().min(1, 'Lesson title is required').max(200),
  description: z.string().trim().max(2000).nullable().optional(),
  lessonType: z.enum([
    'VIDEO',
    'TEXT',
    'PDF',
    'DOWNLOADABLE',
    'EXTERNAL_RESOURCE',
    'ASSIGNMENT',
    'PRACTICE_TEST',
  ]),
  videoProvider: z.enum(['YOUTUBE', 'VIMEO', 'SELF_HOSTED']).nullable().optional(),
  videoReference: z.string().trim().max(500).nullable().optional(),
  textContent: z.string().max(100000).nullable().optional(),
  durationSeconds: z.number().int().min(0).nullable().optional(),
  displayOrder: z.number().int().min(0).optional(),
  isFreePreview: z.boolean().default(false),
  isMandatory: z.boolean().default(true),
  allowDownload: z.boolean().default(false),
  availableFrom: z.string().datetime().nullable().optional(),
});

export const updateCourseLessonSchema = createCourseLessonSchema.partial();

export const createLessonResourceSchema = z.object({
  title: z.string().trim().min(1).max(200),
  fileUrl: z.string().trim().min(1).max(500),
  mimeType: z.string().trim().max(120).nullable().optional(),
  fileSize: z.number().int().min(0).nullable().optional(),
  isDownloadable: z.boolean().default(true),
});

export const updateLessonProgressSchema = z.object({
  isCompleted: z.boolean(),
  watchedSeconds: z.number().int().min(0).optional(),
});


// =============================================================================
// PHASE 5: TEST SERIES, QUESTION BANK & EXAMINATION ENGINE
// =============================================================================

export const testSeriesQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).optional(),
  categoryId: z.string().optional(),
  categorySlug: z.string().optional(),
  pricingType: z.enum(['FREE', 'PAID']).optional(),
});

export const createTestSeriesSchema = z
  .object({
    title: z.string().trim().min(2).max(200),
    slug: slugSchema,
    description: z.string().max(50000).nullable().optional(),
    thumbnailUrl: z.string().trim().max(500).nullable().optional(),
    categoryId: z.string().nullable().optional(),
    subcategoryId: z.string().nullable().optional(),
    subjectId: z.string().nullable().optional(),
    instructorId: z.string().nullable().optional(),
    classGrade: z.string().trim().max(80).nullable().optional(),
    academicSession: z.string().trim().max(80).nullable().optional(),
    examType: z.string().trim().max(100).nullable().optional(),
    language: z.string().trim().min(1).max(60).default('English'),
    difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL_LEVELS']).default('ALL_LEVELS'),
    validityDays: z.number().int().min(1).max(3650).nullable().optional(),
    instructions: z.string().max(50000).nullable().optional(),
    pricingType: z.enum(['FREE', 'PAID']).default('FREE'),
    regularPrice: z.coerce.number().min(0).default(0),
    salePrice: z.coerce.number().min(0).nullable().optional(),
    discountPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
    currency: z.string().trim().min(3).max(10).default('INR'),
    certificateEnabled: z.boolean().default(false),
    seoTitle: z.string().trim().max(191).nullable().optional(),
    metaDescription: z.string().trim().max(320).nullable().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).default('DRAFT'),
  })
  .refine(
    (d) =>
      d.pricingType === 'FREE' ||
      d.salePrice === null ||
      d.salePrice === undefined ||
      d.salePrice <= d.regularPrice,
    { message: 'Sale price cannot exceed regular price', path: ['salePrice'] },
  );

export const updateTestSeriesSchema = z.object({
  title: z.string().trim().min(2).max(200).optional(),
  slug: slugSchema.optional(),
  description: z.string().max(50000).nullable().optional(),
  thumbnailUrl: z.string().trim().max(500).nullable().optional(),
  categoryId: z.string().nullable().optional(),
  subcategoryId: z.string().nullable().optional(),
  subjectId: z.string().nullable().optional(),
  instructorId: z.string().nullable().optional(),
  classGrade: z.string().trim().max(80).nullable().optional(),
  academicSession: z.string().trim().max(80).nullable().optional(),
  examType: z.string().trim().max(100).nullable().optional(),
  language: z.string().trim().min(1).max(60).optional(),
  difficulty: z.enum(['BEGINNER', 'INTERMEDIATE', 'ADVANCED', 'ALL_LEVELS']).optional(),
  validityDays: z.number().int().min(1).max(3650).nullable().optional(),
  instructions: z.string().max(50000).nullable().optional(),
  pricingType: z.enum(['FREE', 'PAID']).optional(),
  regularPrice: z.coerce.number().min(0).optional(),
  salePrice: z.coerce.number().min(0).nullable().optional(),
  discountPercentage: z.coerce.number().min(0).max(100).nullable().optional(),
  currency: z.string().trim().min(3).max(10).optional(),
  certificateEnabled: z.boolean().optional(),
  seoTitle: z.string().trim().max(191).nullable().optional(),
  metaDescription: z.string().trim().max(320).nullable().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).optional(),
});

export const questionOptionInputSchema = z.object({
  optionKey: z.string().trim().min(1).max(16),
  optionText: z.string().trim().min(1).max(5000),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  isCorrect: z.boolean().default(false),
  displayOrder: z.number().int().min(0).default(0),
});

export const questionQuerySchema = paginationQuerySchema.extend({
  subjectId: z.string().optional(),
  topicId: z.string().optional(),
  questionType: z
    .enum([
      'SINGLE_MCQ',
      'MULTI_MCQ',
      'TRUE_FALSE',
      'FILL_BLANK',
      'NUMERICAL',
      'MATCH_FOLLOWING',
      'PASSAGE_BASED',
    ])
    .optional(),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
});

export const createQuestionSchema = z.object({
  subjectId: z.string().nullable().optional(),
  topicId: z.string().nullable().optional(),
  questionType: z.enum([
    'SINGLE_MCQ',
    'MULTI_MCQ',
    'TRUE_FALSE',
    'FILL_BLANK',
    'NUMERICAL',
    'MATCH_FOLLOWING',
    'PASSAGE_BASED',
  ]),
  difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).default('MEDIUM'),
  questionText: z.string().trim().min(1, 'Question text is required').max(50000),
  imageUrl: z.string().trim().max(500).nullable().optional(),
  passageText: z.string().max(50000).nullable().optional(),
  options: z.array(questionOptionInputSchema).default([]),
  correctAnswer: z.unknown(),
  explanation: z.string().max(50000).nullable().optional(),
  marks: z.coerce.number().min(0).default(1),
  negativeMarks: z.coerce.number().min(0).default(0),
  language: z.string().trim().min(1).max(60).default('English'),
  isActive: z.boolean().default(true),
  tags: z.array(z.string().trim().min(1).max(60)).default([]),
});

export const updateQuestionSchema = createQuestionSchema.partial();

export const testsQuerySchema = paginationQuerySchema.extend({
  testSeriesId: z.string().optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).optional(),
  testType: z
    .enum([
      'FULL_MOCK',
      'SUBJECT_WISE',
      'CHAPTER_WISE',
      'TOPIC_WISE',
      'PRACTICE',
      'PREVIOUS_YEAR',
      'DAILY_QUIZ',
      'WEEKLY',
      'MONTHLY',
    ])
    .optional(),
  isFree: z.coerce.boolean().optional(),
});

export const createTestSchema = z.object({
  testSeriesId: z.string().nullable().optional(),
  title: z.string().trim().min(2).max(200),
  slug: slugSchema,
  testType: z
    .enum([
      'FULL_MOCK',
      'SUBJECT_WISE',
      'CHAPTER_WISE',
      'TOPIC_WISE',
      'PRACTICE',
      'PREVIOUS_YEAR',
      'DAILY_QUIZ',
      'WEEKLY',
      'MONTHLY',
    ])
    .default('FULL_MOCK'),
  instructions: z.string().max(50000).nullable().optional(),
  durationMinutes: z.coerce.number().int().min(1).max(600),
  maximumMarks: z.coerce.number().min(0),
  passingMarks: z.coerce.number().min(0).default(0),
  defaultPositiveMarks: z.coerce.number().min(0).default(1),
  defaultNegativeMarks: z.coerce.number().min(0).default(0),
  shuffleQuestions: z.boolean().default(false),
  shuffleOptions: z.boolean().default(false),
  questionsPerPage: z.coerce.number().int().min(1).max(50).default(1),
  attemptLimit: z.coerce.number().int().min(0).max(100).default(1),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  resultPublishAt: z.string().datetime().nullable().optional(),
  immediateResult: z.boolean().default(true),
  allowAnswerChange: z.boolean().default(true),
  allowMarkForReview: z.boolean().default(true),
  isFree: z.boolean().default(false),
  status: z.enum(['DRAFT', 'PUBLISHED', 'SCHEDULED', 'ARCHIVED']).default('DRAFT'),
});

export const updateTestSchema = createTestSchema.partial();

export const createTestSectionSchema = z.object({
  subjectId: z.string().nullable().optional(),
  title: z.string().trim().min(1).max(150),
  durationMinutes: z.coerce.number().int().min(1).nullable().optional(),
  maxMarks: z.coerce.number().min(0).nullable().optional(),
  displayOrder: z.number().int().min(0).optional(),
});

export const assignTestQuestionsSchema = z.object({
  items: z
    .array(
      z.object({
        questionId: z.string().min(1),
        sectionId: z.string().nullable().optional(),
        marksOverride: z.coerce.number().min(0).nullable().optional(),
        negOverride: z.coerce.number().min(0).nullable().optional(),
      }),
    )
    .min(1),
});

export const saveExamAnswerSchema = z.object({
  questionId: z.string().min(1),
  selectedAnswer: z.unknown().nullable().optional(),
  isMarkedForReview: z.boolean().optional(),
  timeSpentSeconds: z.coerce.number().int().min(0).max(86400).optional(),
});

export const leaderboardQuerySchema = z.object({
  testId: z.string().optional(),
  subjectId: z.string().optional(),
  period: z.enum(['all', 'weekly', 'monthly']).default('all'),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});


// =============================================================================
// PHASE 6: PAYMENTS, ORDERS, REFUNDS & COUPONS
// =============================================================================

export const paymentGatewayProviderSchema = z.enum(['RAZORPAY', 'PHONEPE', 'CASHFREE', 'PAYU']);

export const updatePaymentGatewaySchema = z.object({
  isEnabled: z.boolean(),
  isLiveMode: z.boolean().default(false),
  displayOrder: z.coerce.number().int().min(0).default(0),
  credentials: z.record(z.string()).default({}),
});

export const createCouponSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{3,32}$/, 'Coupon code must be 3-32 alphanumeric characters'),
  discountType: z.enum(['PERCENTAGE', 'FIXED']),
  discountValue: z.coerce.number().positive('Discount value must be positive'),
  minOrderAmount: z.coerce.number().min(0).nullable().optional(),
  maxDiscountAmount: z.coerce.number().min(0).nullable().optional(),
  usageLimit: z.coerce.number().int().min(1).nullable().optional(),
  perStudentLimit: z.coerce.number().int().min(1).default(1),
  applicableScope: z.enum(['SITE_WIDE', 'COURSE', 'TEST_SERIES', 'CATEGORY']).default('SITE_WIDE'),
  applicableProductIds: z.array(z.string().min(1)).default([]),
  startsAt: z.string().datetime().nullable().optional(),
  expiresAt: z.string().datetime().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const updateCouponSchema = createCouponSchema.partial();

export const validateCouponSchema = z.object({
  code: z.string().trim().min(1),
  productType: z.enum(['COURSE', 'TEST_SERIES']),
  productId: z.string().min(1),
});

export const createOrderSchema = z.object({
  productType: z.enum(['COURSE', 'TEST_SERIES']),
  productId: z.string().min(1),
  couponCode: z.string().trim().optional(),
});

export const initiatePaymentSchema = z.object({
  provider: paymentGatewayProviderSchema,
});

export const verifyPaymentSchema = z.object({
  providerPayload: z.record(z.unknown()).default({}),
});

export const ordersQuerySchema = paginationQuerySchema.extend({
  status: z
    .enum(['PENDING', 'PAID', 'FAILED', 'CANCELLED', 'REFUNDED', 'PARTIALLY_REFUNDED'])
    .optional(),
});

export const createRefundSchema = z.object({
  amount: z.coerce.number().positive('Refund amount must be positive'),
  reason: z.string().trim().max(255).optional(),
  revokeEnrollment: z.boolean().default(false),
});

// =============================================================================
// PHASE 7: SMTP CONFIGURATION, EMAIL TEMPLATES, EMAIL LOGS & NOTIFICATIONS
// =============================================================================

export const smtpProviderSchema = z.enum(['GMAIL', 'BREVO', 'SENDGRID', 'CUSTOM']);
export const smtpEncryptionSchema = z.enum(['TLS', 'SSL', 'NONE']);

export const updateEmailConfigSchema = z.object({
  provider: smtpProviderSchema,
  isEnabled: z.boolean(),
  host: z.string().trim().min(1, 'SMTP host is required').max(191),
  port: z.coerce.number().int().min(1).max(65535),
  username: z.string().trim().min(1, 'SMTP username is required').max(191),
  password: z.string().optional(),
  encryption: smtpEncryptionSchema.default('TLS'),
  fromName: z.string().trim().min(1, 'From name is required').max(150),
  fromEmail: z.string().trim().email('Valid From email is required').max(191),
  replyToEmail: z
    .union([z.string().trim().email('Valid Reply-To email is required').max(191), z.literal('')])
    .nullable()
    .optional(),
});

export const sendTestEmailSchema = z.object({
  toEmail: z.string().trim().email('Valid recipient email is required'),
  subject: z.string().trim().min(1).max(200).optional(),
});

export const createEmailTemplateSchema = z.object({
  code: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9_]{2,64}$/, 'Template code must use lowercase letters, numbers, or underscores'),
  name: z.string().trim().min(2).max(150),
  subject: z.string().trim().min(1).max(255),
  htmlBody: z.string().trim().min(1),
  textBody: z.string().trim().min(1),
  isActive: z.boolean().default(true),
});

export const updateEmailTemplateSchema = z.object({
  name: z.string().trim().min(2).max(150).optional(),
  subject: z.string().trim().min(1).max(255).optional(),
  htmlBody: z.string().trim().min(1).optional(),
  textBody: z.string().trim().min(1).optional(),
  isActive: z.boolean().optional(),
});

export const emailLogsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(['QUEUED', 'SENT', 'FAILED']).optional(),
});

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(200),
  message: z.string().trim().min(2, 'Message is required').max(4000),
  type: z.enum(['INFO', 'SUCCESS', 'WARNING', 'ANNOUNCEMENT']).default('ANNOUNCEMENT'),
  linkUrl: z
    .union([z.string().trim().max(500), z.literal('')])
    .nullable()
    .optional(),
  targetAudience: z.enum(['ALL_STUDENTS', 'SINGLE_USER']).default('ALL_STUDENTS'),
  userId: z.string().trim().optional(),
});

export const notificationsQuerySchema = paginationQuerySchema.extend({
  unreadOnly: z
    .union([z.boolean(), z.enum(['true', 'false'])])
    .transform((v) => (typeof v === 'boolean' ? v : v === 'true'))
    .optional(),
});

// =============================================================================
// PHASE 8: STUDENT PROFILE, ASSIGNMENTS & CERTIFICATES
// =============================================================================

export const updateStudentProfileSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters').max(120),
  phone: z
    .union([z.string().trim().min(7).max(25), z.literal('')])
    .nullable()
    .optional(),
  classGrade: z.union([z.string().trim().max(80), z.literal('')]).nullable().optional(),
  academicSession: z.union([z.string().trim().max(80), z.literal('')]).nullable().optional(),
  board: z.union([z.string().trim().max(120), z.literal('')]).nullable().optional(),
  schoolName: z.union([z.string().trim().max(191), z.literal('')]).nullable().optional(),
  city: z.union([z.string().trim().max(100), z.literal('')]).nullable().optional(),
  state: z.union([z.string().trim().max(100), z.literal('')]).nullable().optional(),
  displayName: z.union([z.string().trim().max(100), z.literal('')]).nullable().optional(),
});

export const submitAssignmentSchema = z
  .object({
    submissionText: z.string().trim().max(20000).optional(),
    attachmentUrl: z
      .union([z.string().trim().url('Provide a valid URL').max(500), z.literal('')])
      .nullable()
      .optional(),
  })
  .refine(
    (v) => Boolean(v.submissionText?.trim() || v.attachmentUrl?.trim()),
    'Provide either submission text or an attachment link.',
  );

// =============================================================================
// PHASE 9: REPORTS, AUDIT LOGS, ASSIGNMENTS ADMIN & CERTIFICATES ADMIN
// =============================================================================

export const reportsQuerySchema = z.object({
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const exportReportQuerySchema = reportsQuerySchema.extend({
  type: z
    .enum(['revenue', 'enrollments', 'exams', 'payments', 'refunds', 'courses', 'test-series'])
    .default('revenue'),
  format: z.enum(['csv', 'xlsx', 'pdf']).default('csv'),
});

export const auditLogsQuerySchema = paginationQuerySchema.extend({
  action: z.string().trim().optional(),
  entityType: z.string().trim().optional(),
  startDate: z.string().optional(),
  endDate: z.string().optional(),
});

export const createAdminAssignmentSchema = z.object({
  courseId: z.string().min(1, 'Course is required'),
  lessonId: z.union([z.string().min(1), z.literal('')]).nullable().optional(),
  title: z.string().trim().min(2, 'Title is required').max(200),
  instructions: z.string().trim().min(2, 'Instructions are required').max(20000),
  maxMarks: z.coerce.number().positive('Max marks must be positive').max(10000).default(100),
  dueDate: z.union([z.string().datetime(), z.literal('')]).nullable().optional(),
});

export const updateAdminAssignmentSchema = createAdminAssignmentSchema.partial();

export const gradeAssignmentSubmissionSchema = z.object({
  marksObtained: z.coerce.number().min(0, 'Marks cannot be negative'),
  feedback: z.union([z.string().trim().max(4000), z.literal('')]).nullable().optional(),
});

export const createCertificateTemplateSchema = z.object({
  name: z.string().trim().min(2, 'Template name is required').max(150),
  logoUrl: z.union([z.string().trim().max(500), z.literal('')]).nullable().optional(),
  signatureUrl: z.union([z.string().trim().max(500), z.literal('')]).nullable().optional(),
  backgroundUrl: z.union([z.string().trim().max(500), z.literal('')]).nullable().optional(),
  titleText: z.string().trim().min(2).max(150).default('Certificate of Completion'),
  subtitleText: z
    .string()
    .trim()
    .min(2)
    .max(500)
    .default('This certifies that {{student_name}} has successfully completed {{item_title}}.'),
  validityDays: z.coerce.number().int().positive().nullable().optional(),
  isDefault: z.boolean().default(false),
});

export const updateCertificateTemplateSchema = createCertificateTemplateSchema.partial();

export const issueCertificateManualSchema = z
  .object({
    userId: z.string().min(1, 'Student userId is required'),
    templateId: z.string().min(1, 'Certificate template is required'),
    courseId: z.union([z.string().min(1), z.literal('')]).nullable().optional(),
    testSeriesId: z.union([z.string().min(1), z.literal('')]).nullable().optional(),
  })
  .refine(
    (v) => Boolean(v.courseId || v.testSeriesId),
    'Select either a course or a test series.',
  );
