export type ApiSuccessResponse<T> = {
  success: true;
  message?: string;
  data: T;
  meta?: PaginationMeta;
  requestId?: string;
};

export type ApiErrorResponse = {
  success: false;
  message: string;
  code: string;
  details?: Record<string, unknown> | Array<{ path: string; message: string }>;
  requestId?: string;
};

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export type HealthStatus = {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  timestamp: string;
  uptimeSeconds: number;
  database: {
    connected: boolean;
    latencyMs?: number;
  };
};

export type UserStatusType =
  | 'PENDING_VERIFICATION'
  | 'ACTIVE'
  | 'SUSPENDED'
  | 'DEACTIVATED';

export type AuthStudentProfile = {
  id: string;
  classGrade: string | null;
  academicSession: string | null;
  board: string | null;
  schoolName: string | null;
  city: string | null;
  state: string | null;
  displayName: string | null;
};

export type AuthUser = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  status: UserStatusType;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  roles: string[];
  permissions: string[];
  studentProfile: AuthStudentProfile | null;
};

export type AuthSessionInfo = {
  id: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
};

export type AdminUserSummary = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  status: UserStatusType;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  roles: Array<{ id: string; code: string; name: string }>;
};

export type PermissionSummary = {
  id: string;
  code: string;
  name: string;
  module: string;
  description: string | null;
};

export type RoleSummary = {
  id: string;
  code: string;
  name: string;
  description: string | null;
  isSystem: boolean;
  userCount: number;
  permissions: string[];
};

export type AdminDashboardOverview = {
  metrics: {
    totalStudents: number;
    activeStudents: number;
    totalCourses: number;
    publishedCourses: number;
    totalTestSeries: number;
    totalExamAttempts: number;
    totalRevenue: number;
    monthlyRevenue: number;
    todayRegistrations: number;
  };
  charts: {
    dailyActivity: Array<{
      date: string;
      registrations: number;
      enrollments: number;
      examAttempts: number;
      revenue: number;
    }>;
  };
  recentTransactions: Array<{
    id: string;
    orderNumber: string;
    studentName: string;
    totalAmount: number;
    currency: string;
    status: string;
    createdAt: string;
  }>;
  recentStudents: Array<{
    id: string;
    fullName: string;
    email: string;
    status: UserStatusType;
    createdAt: string;
  }>;
  popularCourses: Array<{
    id: string;
    title: string;
    slug: string;
    enrollmentCount: number;
  }>;
  popularTestSeries: Array<{
    id: string;
    title: string;
    slug: string;
    enrollmentCount: number;
  }>;
};

export type PublishStatusType = 'DRAFT' | 'PUBLISHED' | 'SCHEDULED' | 'ARCHIVED';

export type PublicMenuItem = {
  id: string;
  label: string;
  url: string;
  target: '_self' | '_blank';
  isMegaMenu: boolean;
  displayOrder: number;
  children: PublicMenuItem[];
};

export type PublicMenu = {
  id: string;
  name: string;
  slug: string;
  location: 'HEADER' | 'FOOTER' | 'SIDEBAR';
  isActive?: boolean;
  items: PublicMenuItem[];
};

export type PageBlockType =
  | 'hero'
  | 'heading'
  | 'rich_text'
  | 'image'
  | 'gallery'
  | 'video'
  | 'buttons'
  | 'features'
  | 'statistics'
  | 'testimonials'
  | 'course_listings'
  | 'test_series_listings'
  | 'pricing_tables'
  | 'faq'
  | 'contact_form'
  | 'cta'
  | 'custom_html';

export type PageSectionBlock = {
  id: string;
  type: PageBlockType;
  title?: string;
  isEnabled: boolean;
  displayOrder: number;
  config: Record<string, unknown>;
};

export type PublicPageSummary = {
  id: string;
  title: string;
  slug: string;
  isHomepage: boolean;
  customCss?: string | null;
  seoTitle?: string | null;
  metaDescription?: string | null;
  metaKeywords?: string | null;
  canonicalUrl?: string | null;
  ogTitle?: string | null;
  ogDescription?: string | null;
  ogImage?: string | null;
  robotsIndex: boolean;
  robotsFollow: boolean;
  sections: PageSectionBlock[];
};

export type AdminPageSummary = {
  id: string;
  title: string;
  slug: string;
  isHomepage: boolean;
  status: PublishStatusType;
  publishedAt: string | null;
  scheduledAt: string | null;
  seoTitle: string | null;
  updatedAt: string;
  sectionCount: number;
};

export type AdminPageDetail = PublicPageSummary & {
  status: PublishStatusType;
  publishedAt: string | null;
  scheduledAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type MediaTypeKind = 'IMAGE' | 'PDF' | 'VIDEO' | 'DOCUMENT' | 'OTHER';

export type MediaItemSummary = {
  id: string;
  fileName: string;
  originalName: string;
  mimeType: string;
  mediaType: MediaTypeKind;
  sizeBytes: number;
  publicUrl: string;
  altText: string | null;
  createdAt: string;
  updatedAt: string;
};

export type SiteSettingRecord = {
  id: string;
  key: string;
  group: string;
  value: unknown;
  isPublic: boolean;
  updatedAt: string;
};

export type PublicSiteConfig = {
  general: {
    siteName: string;
    tagline: string;
    logoUrl: string | null;
    faviconUrl: string | null;
    websiteUrl: string;
    contactEmail: string;
    phone: string;
    address: string;
    timezone: string;
    dateFormat: string;
    currency: string;
    defaultLanguage: string;
  };
  appearance: {
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    backgroundColor: string;
    headerStyle: string;
    footerCopyright: string;
  };
  seo: {
    defaultMetaTitle: string;
    defaultMetaDescription: string;
    defaultOgImage: string | null;
    googleVerification: string | null;
    analyticsId: string | null;
  };
  system: {
    maintenanceMode: boolean;
    registrationEnabled: boolean;
  };
  menus: {
    header: PublicMenu | null;
    footer: PublicMenu | null;
  };
  homepage: PublicPageSummary | null;
};

export type CategoryTargetTypeKind = 'COURSE' | 'TEST_SERIES' | 'BLOG' | 'RESOURCE';

export type CategorySummary = {
  id: string;
  name: string;
  slug: string;
  targetType: CategoryTargetTypeKind;
  description: string | null;
  imageUrl: string | null;
  icon: string | null;
  parentId: string | null;
  displayOrder: number;
  isActive: boolean;
  seoTitle: string | null;
  metaDescription: string | null;
  courseCount: number;
  testSeriesCount: number;
  children?: CategorySummary[];
};

export type TopicSummary = {
  id: string;
  subjectId: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
};

export type SubjectSummary = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  isActive: boolean;
  topics: TopicSummary[];
};

export type InstructorSummary = {
  id: string;
  userId: string;
  fullName: string;
  email: string;
  avatarUrl: string | null;
  headline: string | null;
  bio: string | null;
  socialLinks: Record<string, string> | null;
  isActive: boolean;
  courseCount: number;
  testSeriesCount: number;
};

export type PricingTypeKind = 'FREE' | 'PAID';
export type DifficultyLevelKind = 'BEGINNER' | 'INTERMEDIATE' | 'ADVANCED' | 'ALL_LEVELS';
export type LessonTypeKind =
  | 'VIDEO'
  | 'TEXT'
  | 'PDF'
  | 'DOWNLOADABLE'
  | 'EXTERNAL_RESOURCE'
  | 'ASSIGNMENT'
  | 'PRACTICE_TEST';
export type VideoProviderKind = 'YOUTUBE' | 'VIMEO' | 'SELF_HOSTED';

export type LessonResourceSummary = {
  id: string;
  lessonId: string;
  title: string;
  fileUrl: string;
  mimeType: string | null;
  fileSize: number | null;
  isDownloadable: boolean;
};

export type CourseLessonSummary = {
  id: string;
  moduleId: string;
  title: string;
  description: string | null;
  lessonType: LessonTypeKind;
  videoProvider: VideoProviderKind | null;
  videoReference: string | null;
  textContent: string | null;
  durationSeconds: number | null;
  displayOrder: number;
  isFreePreview: boolean;
  isMandatory: boolean;
  allowDownload: boolean;
  availableFrom: string | null;
  resources: LessonResourceSummary[];
};

export type CourseModuleSummary = {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  displayOrder: number;
  lessons: CourseLessonSummary[];
};

export type CourseListItem = {
  id: string;
  title: string;
  slug: string;
  shortDescription: string | null;
  thumbnailUrl: string | null;
  featuredImageUrl: string | null;
  language: string;
  difficulty: DifficultyLevelKind;
  durationText: string | null;
  pricingType: PricingTypeKind;
  regularPrice: number;
  salePrice: number | null;
  discountPercentage: number | null;
  currency: string;
  status: PublishStatusType;
  category: { id: string; name: string; slug: string } | null;
  subcategory: { id: string; name: string; slug: string } | null;
  instructor: { id: string; fullName: string; headline: string | null } | null;
  moduleCount: number;
  lessonCount: number;
  enrollmentCount: number;
  publishedAt: string | null;
  updatedAt: string;
};

export type CourseDetail = CourseListItem & {
  fullDescription: string | null;
  previewVideoUrl: string | null;
  classGrade: string | null;
  academicSession: string | null;
  validityDays: number | null;
  taxPercentage: number;
  certificateEnabled: boolean;
  requirements: string[];
  learningOutcomes: string[];
  whatStudentsWillLearn: string[];
  syllabus: Array<{ title: string; summary: string }>;
  faqs: Array<{ question: string; answer: string }>;
  tags: string[];
  seoTitle: string | null;
  metaDescription: string | null;
  metaKeywords: string | null;
  modules: CourseModuleSummary[];
};

export type StudentCourseEnrollmentSummary = {
  enrollmentId: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'REVOKED';
  progressPercent: number;
  enrolledAt: string;
  expiresAt: string | null;
  completedAt: string | null;
  course: CourseListItem;
};

export type StudentCoursePlayerData = {
  enrollment: {
    id: string;
    status: string;
    progressPercent: number;
    enrolledAt: string;
    expiresAt: string | null;
    completedAt: string | null;
  };
  course: CourseDetail;
  completedLessonIds: string[];
};


// =============================================================================
// PHASE 5: TEST SERIES, QUESTION BANK & EXAMINATION ENGINE
// =============================================================================

export type TestTypeKind =
  | 'FULL_MOCK'
  | 'SUBJECT_WISE'
  | 'CHAPTER_WISE'
  | 'TOPIC_WISE'
  | 'PRACTICE'
  | 'PREVIOUS_YEAR'
  | 'DAILY_QUIZ'
  | 'WEEKLY'
  | 'MONTHLY';

export type QuestionTypeKind =
  | 'SINGLE_MCQ'
  | 'MULTI_MCQ'
  | 'TRUE_FALSE'
  | 'FILL_BLANK'
  | 'NUMERICAL'
  | 'MATCH_FOLLOWING'
  | 'PASSAGE_BASED';

export type QuestionDifficultyKind = 'EASY' | 'MEDIUM' | 'HARD';

export type AttemptStatusKind =
  | 'IN_PROGRESS'
  | 'SUBMITTED'
  | 'AUTO_SUBMITTED'
  | 'EVALUATED'
  | 'CANCELLED';

export type QuestionOptionSummary = {
  id: string;
  optionKey: string;
  optionText: string;
  imageUrl: string | null;
  displayOrder: number;
  isCorrect?: boolean;
};

export type QuestionSummary = {
  id: string;
  subjectId: string | null;
  subjectName: string | null;
  topicId: string | null;
  topicName: string | null;
  questionType: QuestionTypeKind;
  difficulty: QuestionDifficultyKind;
  questionText: string;
  imageUrl: string | null;
  passageText: string | null;
  correctAnswer?: unknown;
  explanation?: string | null;
  marks: number;
  negativeMarks: number;
  language: string;
  isActive: boolean;
  tags: string[];
  options: QuestionOptionSummary[];
  createdAt: string;
};

export type TestSectionSummary = {
  id: string;
  testId: string;
  subjectId: string | null;
  subjectName: string | null;
  title: string;
  durationMinutes: number | null;
  maxMarks: number | null;
  displayOrder: number;
};

export type TestQuestionSummary = {
  id: string;
  testId: string;
  sectionId: string | null;
  questionId: string;
  marksOverride: number | null;
  negOverride: number | null;
  displayOrder: number;
  question: QuestionSummary;
};

export type TestListItem = {
  id: string;
  testSeriesId: string | null;
  testSeriesTitle: string | null;
  title: string;
  slug: string;
  testType: TestTypeKind;
  totalQuestions: number;
  durationMinutes: number;
  maximumMarks: number;
  passingMarks: number;
  defaultPositiveMarks: number;
  defaultNegativeMarks: number;
  attemptLimit: number;
  isFree: boolean;
  status: PublishStatusType;
  startsAt: string | null;
  endsAt: string | null;
  immediateResult: boolean;
  resultPublishAt: string | null;
  updatedAt: string;
};

export type TestDetail = TestListItem & {
  instructions: string | null;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  questionsPerPage: number;
  allowAnswerChange: boolean;
  allowMarkForReview: boolean;
  sections: TestSectionSummary[];
  testQuestions: TestQuestionSummary[];
};

export type TestSeriesListItem = {
  id: string;
  title: string;
  slug: string;
  description: string | null;
  thumbnailUrl: string | null;
  classGrade: string | null;
  academicSession: string | null;
  examType: string | null;
  language: string;
  difficulty: DifficultyLevelKind;
  totalTests: number;
  validityDays: number | null;
  pricingType: PricingTypeKind;
  regularPrice: number;
  salePrice: number | null;
  discountPercentage: number | null;
  currency: string;
  status: PublishStatusType;
  category: { id: string; name: string; slug: string } | null;
  subject: { id: string; name: string; slug: string } | null;
  instructor: { id: string; fullName: string; headline: string | null } | null;
  enrollmentCount: number;
  updatedAt: string;
};

export type TestSeriesDetail = TestSeriesListItem & {
  instructions: string | null;
  certificateEnabled: boolean;
  seoTitle: string | null;
  metaDescription: string | null;
  tests: TestListItem[];
};

export type StudentTestSeriesEnrollmentSummary = {
  enrollmentId: string;
  status: 'ACTIVE' | 'EXPIRED' | 'CANCELLED' | 'REVOKED';
  enrolledAt: string;
  expiresAt: string | null;
  testSeries: TestSeriesListItem;
};

export type ExamQuestionForStudent = {
  questionId: string;
  sectionId: string | null;
  sectionTitle: string | null;
  questionType: QuestionTypeKind;
  questionText: string;
  imageUrl: string | null;
  passageText: string | null;
  marks: number;
  negativeMarks: number;
  options: Array<{
    optionKey: string;
    optionText: string;
    imageUrl: string | null;
  }>;
};

export type ExamSavedAnswer = {
  questionId: string;
  selectedAnswer: unknown;
  isMarkedForReview: boolean;
  timeSpentSeconds: number;
};

export type ExamAttemptState = {
  attemptId: string;
  attemptNumber: number;
  status: AttemptStatusKind;
  startedAt: string;
  serverDeadline: string;
  remainingSeconds: number;
  test: {
    id: string;
    title: string;
    slug: string;
    durationMinutes: number;
    maximumMarks: number;
    questionsPerPage: number;
    allowAnswerChange: boolean;
    allowMarkForReview: boolean;
    instructions: string | null;
  };
  questions: ExamQuestionForStudent[];
  answers: ExamSavedAnswer[];
};

export type BreakdownEntry = {
  id: string;
  name: string;
  totalQuestions: number;
  correctCount: number;
  incorrectCount: number;
  unattemptedCount: number;
  marksObtained: number;
  totalMarks: number;
  accuracyPercent: number;
};

export type ExamResultDetail = {
  attemptId: string;
  testId: string;
  testTitle: string;
  status: AttemptStatusKind;
  resultPublished: boolean;
  resultPublishAt: string | null;
  submittedAt: string | null;
  result: {
    totalQuestions: number;
    correctCount: number;
    incorrectCount: number;
    unattemptedCount: number;
    totalMarks: number;
    marksObtained: number;
    accuracyPercent: number;
    percentageScore: number;
    timeTakenSeconds: number;
    rank: number | null;
    isPassed: boolean;
    subjectBreakdown: BreakdownEntry[];
    topicBreakdown: BreakdownEntry[];
  } | null;
  questionReviews: Array<{
    questionId: string;
    questionType: QuestionTypeKind;
    questionText: string;
    passageText: string | null;
    options: QuestionOptionSummary[];
    selectedAnswer: unknown;
    correctAnswer: unknown;
    explanation: string | null;
    isCorrect: boolean | null;
    marksAwarded: number;
    timeSpentSeconds: number;
  }>;
};

export type StudentAttemptHistoryItem = {
  attemptId: string;
  testId: string;
  testTitle: string;
  testSlug: string;
  attemptNumber: number;
  status: AttemptStatusKind;
  startedAt: string;
  submittedAt: string | null;
  marksObtained: number | null;
  totalMarks: number | null;
  percentageScore: number | null;
  accuracyPercent: number | null;
  rank: number | null;
  isPassed: boolean | null;
};

export type LeaderboardEntry = {
  rank: number;
  displayName: string;
  marksObtained: number;
  totalMarks: number;
  percentageScore: number;
  accuracyPercent: number;
  timeTakenSeconds: number;
  testTitle?: string;
};


// =============================================================================
// PHASE 6: PAYMENTS, ORDERS, REFUNDS & COUPONS
// =============================================================================

export type PaymentGatewayProviderKind = 'RAZORPAY' | 'PHONEPE' | 'CASHFREE' | 'PAYU';
export type OrderStatusKind =
  | 'PENDING'
  | 'PAID'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED';
export type PaymentStatusKind =
  | 'INITIATED'
  | 'PENDING'
  | 'SUCCESS'
  | 'FAILED'
  | 'CANCELLED'
  | 'REFUNDED';
export type RefundStatusKind = 'REQUESTED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
export type DiscountTypeKind = 'PERCENTAGE' | 'FIXED';
export type ProductTypeKind = 'COURSE' | 'TEST_SERIES';

export type PublicPaymentGatewaySummary = {
  provider: PaymentGatewayProviderKind;
  isLiveMode: boolean;
  displayOrder: number;
};

export type AdminPaymentGatewayConfigSummary = {
  provider: PaymentGatewayProviderKind;
  isEnabled: boolean;
  isLiveMode: boolean;
  displayOrder: number;
  updatedAt: string | null;
  // Non-secret public identifiers + boolean flags indicating stored secrets
  credentialsPreview: Record<string, string | boolean>;
};

export type CouponSummary = {
  id: string;
  code: string;
  discountType: DiscountTypeKind;
  discountValue: number;
  minOrderAmount: number | null;
  maxDiscountAmount: number | null;
  usageLimit: number | null;
  perStudentLimit: number;
  usedCount: number;
  applicableScope: string;
  applicableProductIds: string[];
  startsAt: string | null;
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
};

export type CouponValidationResult = {
  valid: boolean;
  couponId: string;
  code: string;
  discountAmount: number;
  subtotalAmount: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
};

export type OrderItemSummary = {
  id: string;
  productType: ProductTypeKind;
  productId: string;
  title: string;
  unitPrice: number;
  taxAmount: number;
  totalPrice: number;
};

export type RefundSummary = {
  id: string;
  paymentId: string;
  amount: number;
  reason: string | null;
  gatewayRefundId: string | null;
  status: RefundStatusKind;
  processedAt: string | null;
  createdAt: string;
};

export type PaymentSummary = {
  id: string;
  orderId: string;
  provider: PaymentGatewayProviderKind;
  gatewayOrderId: string | null;
  gatewayTransactionId: string | null;
  amount: number;
  currency: string;
  status: PaymentStatusKind;
  verifiedAt: string | null;
  createdAt: string;
  refunds: RefundSummary[];
};

export type OrderSummary = {
  id: string;
  orderNumber: string;
  userId: string;
  studentName?: string;
  studentEmail?: string;
  couponCode: string | null;
  subtotalAmount: number;
  discountAmount: number;
  taxAmount: number;
  totalAmount: number;
  currency: string;
  status: OrderStatusKind;
  paidAt: string | null;
  createdAt: string;
  items: OrderItemSummary[];
  payments: PaymentSummary[];
};

export type PaymentInitiationResponse = {
  paymentId: string;
  orderId: string;
  orderNumber: string;
  provider: PaymentGatewayProviderKind;
  amount: number;
  currency: string;
  isLiveMode: boolean;
  checkoutMode: 'SDK_POPUP' | 'REDIRECT_URL' | 'FORM_POST';
  redirectUrl?: string;
  formActionUrl?: string;
  formFields?: Record<string, string>;
  sdkPayload?: Record<string, unknown>;
};

// =============================================================================
// PHASE 7: SMTP CONFIGURATION, EMAIL TEMPLATES, EMAIL QUEUE & NOTIFICATIONS
// =============================================================================

export type SmtpProviderKind = 'GMAIL' | 'BREVO' | 'SENDGRID' | 'CUSTOM';
export type SmtpEncryptionKind = 'TLS' | 'SSL' | 'NONE';
export type EmailLogStatusKind = 'QUEUED' | 'SENT' | 'FAILED';

export type EmailConfigurationSummary = {
  id: string;
  provider: SmtpProviderKind;
  isEnabled: boolean;
  host: string;
  port: number;
  username: string;
  hasPassword: boolean;
  encryption: SmtpEncryptionKind;
  fromName: string;
  fromEmail: string;
  replyToEmail: string | null;
  lastTestedAt: string | null;
  lastTestSuccess: boolean | null;
  lastTestError: string | null;
  updatedAt: string;
};

export type EmailTemplateSummary = {
  id: string;
  code: string;
  name: string;
  subject: string;
  htmlBody: string;
  textBody: string;
  isActive: boolean;
  updatedAt: string;
};

export type EmailLogSummary = {
  id: string;
  templateCode: string | null;
  toEmail: string;
  subject: string;
  status: EmailLogStatusKind;
  attempts: number;
  errorMessage: string | null;
  sentAt: string | null;
  createdAt: string;
};

export type NotificationSummary = {
  id: string;
  userId: string | null;
  title: string;
  message: string;
  type: string;
  linkUrl: string | null;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
};

export type NotificationsPageResult = {
  items: NotificationSummary[];
  unreadCount: number;
};

// =============================================================================
// PHASE 8: STUDENT DASHBOARD OVERVIEW, PROFILE, ASSIGNMENTS & CERTIFICATES
// =============================================================================

export type StudentOverviewData = {
  coursesSummary: {
    totalEnrolled: number;
    inProgress: number;
    completed: number;
    items: Array<{
      enrollmentId: string;
      courseId: string;
      title: string;
      slug: string;
      thumbnailUrl: string | null;
      progressPercent: number;
      completedLessons: number;
      totalLessons: number;
      expiresAt: string | null;
    }>;
  };
  examsSummary: {
    enrolledTestSeries: number;
    testsAttempted: number;
    averageScorePercent: number;
    bestScorePercent: number;
    overallAccuracyPercent: number;
    scoreTrend: Array<{
      attemptId: string;
      testTitle: string;
      percentageScore: number;
      accuracyPercent: number;
      submittedAt: string;
    }>;
  };
  recentResults: Array<{
    attemptId: string;
    testId: string;
    testTitle: string;
    marksObtained: number;
    totalMarks: number;
    percentageScore: number;
    accuracyPercent: number;
    rank: number | null;
    isPassed: boolean;
    submittedAt: string;
  }>;
  upcomingExams: Array<{
    id: string;
    title: string;
    slug: string;
    durationMinutes: number;
    totalQuestions: number;
    maximumMarks: number;
    startsAt: string | null;
    endsAt: string | null;
    attemptsUsed: number;
    attemptLimit: number;
    testSeriesTitle: string | null;
  }>;
  recentNotifications: NotificationSummary[];
  unreadNotificationCount: number;
  certificatesCount: number;
  ordersCount: number;
};

export type StudentAssignmentItem = {
  id: string;
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  title: string;
  instructions: string;
  maxMarks: number;
  dueDate: string | null;
  submission: {
    id: string;
    submissionText: string | null;
    attachmentUrl: string | null;
    marksObtained: number | null;
    feedback: string | null;
    submittedAt: string;
    gradedAt: string | null;
  } | null;
};

export type StudentCertificateItem = {
  id: string;
  certificateNumber: string;
  title: string;
  itemType: 'COURSE' | 'TEST_SERIES';
  studentName: string;
  templateName: string;
  logoUrl: string | null;
  signatureUrl: string | null;
  backgroundUrl: string | null;
  issuedAt: string;
  expiresAt: string | null;
};

export type EligibleCourseCertificate = {
  courseId: string;
  courseTitle: string;
  courseSlug: string;
  completedAt: string | null;
};

export type StudentCertificatesResponse = {
  issued: StudentCertificateItem[];
  eligibleCourses: EligibleCourseCertificate[];
};

export type PublicCertificateVerification = {
  valid: boolean;
  certificateNumber: string;
  studentName: string;
  itemTitle: string;
  itemType: 'COURSE' | 'TEST_SERIES';
  issuedAt: string;
  expiresAt: string | null;
  isExpired: boolean;
};

// =============================================================================
// PHASE 9: REPORTS & ANALYTICS, AUDIT LOGS, ASSIGNMENTS & CERTIFICATES ADMIN
// =============================================================================

export type ReportDatasetType =
  | 'revenue'
  | 'enrollments'
  | 'exams'
  | 'payments'
  | 'refunds'
  | 'courses'
  | 'test-series';

export type ReportExportFormat = 'csv' | 'xlsx' | 'pdf';

export type AdminAnalyticsReport = {
  scopedToInstructor: boolean;
  summary: {
    totalRevenue: number;
    periodRevenue: number;
    totalRefunds: number;
    studentRegistrations: number;
    activeStudents: number;
    totalEnrollments: number;
    examAttempts: number;
    averageExamScorePercent: number;
    passRatePercent: number;
  };
  monthlyRevenue: Array<{
    month: string;
    revenue: number;
    orders: number;
  }>;
  courseRevenue: Array<{
    courseId: string;
    title: string;
    enrollments: number;
    revenue: number;
  }>;
  testSeriesRevenue: Array<{
    testSeriesId: string;
    title: string;
    enrollments: number;
    revenue: number;
  }>;
  examPerformance: Array<{
    testId: string;
    title: string;
    attempts: number;
    averageMarks: number;
    maximumMarks: number;
    passRatePercent: number;
  }>;
  subjectPerformance: Array<{
    subjectName: string;
    attempts: number;
    accuracyPercent: number;
  }>;
  popularCourses: Array<{
    id: string;
    title: string;
    enrollments: number;
    pricingType: string;
  }>;
  popularTestSeries: Array<{
    id: string;
    title: string;
    enrollments: number;
    pricingType: string;
  }>;
  recentPayments: Array<{
    id: string;
    orderNumber: string;
    provider: string;
    amount: number;
    currency: string;
    status: string;
    createdAt: string;
  }>;
  recentRefunds: Array<{
    id: string;
    orderNumber: string;
    amount: number;
    reason: string | null;
    status: string;
    createdAt: string;
  }>;
};

export type AuditLogEntry = {
  id: string;
  userId: string | null;
  actorName: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
  metadata: unknown;
  createdAt: string;
};

export type AdminAssignmentSummary = {
  id: string;
  courseId: string;
  courseTitle: string;
  lessonId: string | null;
  title: string;
  instructions: string;
  maxMarks: number;
  dueDate: string | null;
  submissionsCount: number;
  gradedCount: number;
  createdAt: string;
};

export type AdminAssignmentSubmissionItem = {
  id: string;
  assignmentId: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  submissionText: string | null;
  attachmentUrl: string | null;
  marksObtained: number | null;
  feedback: string | null;
  submittedAt: string;
  gradedAt: string | null;
};

export type AdminCertificateTemplateItem = {
  id: string;
  name: string;
  logoUrl: string | null;
  signatureUrl: string | null;
  backgroundUrl: string | null;
  layoutConfig: {
    titleText?: string;
    subtitleText?: string;
  };
  validityDays: number | null;
  isDefault: boolean;
  certificatesCount: number;
  createdAt: string;
};

export type AdminIssuedCertificateItem = {
  id: string;
  certificateNumber: string;
  userId: string;
  studentName: string;
  studentEmail: string;
  title: string;
  itemType: 'COURSE' | 'TEST_SERIES';
  templateName: string;
  issuedAt: string;
  expiresAt: string | null;
};
