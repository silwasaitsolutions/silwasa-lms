import { expect, test, type Page, type Route } from '@playwright/test';
import { PERMISSIONS, ROLE_CODES } from '@lms/shared';

function jsonSuccess(route: Route, data: unknown, status = 200, meta?: unknown) {
  return route.fulfill({
    status,
    contentType: 'application/json',
    body: JSON.stringify({ success: true, data, ...(meta ? { meta } : {}) }),
  });
}

async function setupApiMocks(page: Page, role: 'student' | 'admin' | 'anon' = 'anon') {
  let currentRole = role;

  await page.route('**/api/v1/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const pathname = url.pathname.replace('/api/v1', '');

    if (pathname === '/public/site-config') {
      return jsonSuccess(route, {
        settings: {
          'general.siteName': 'Academy Pro LMS',
          'general.tagline': 'Learn & Master',
        },
        headerMenu: [
          { id: 'm1', label: 'Courses', url: '/courses', target: '_self', displayOrder: 0, children: [] },
          { id: 'm2', label: 'Test Series', url: '/test-series', target: '_self', displayOrder: 1, children: [] },
        ],
        footerMenu: [],
        homepage: {
          id: 'home',
          title: 'Home',
          slug: 'home',
          seoTitle: 'Academy Pro LMS',
          metaDescription: 'LMS',
          sections: [
            {
              id: 's1',
              blockType: 'hero',
              displayOrder: 0,
              isEnabled: true,
              content: {
                heading: 'Master Competitive Exams',
                subheading: 'Database-driven courses and live mock tests.',
                ctaLabel: 'Explore Courses',
                ctaHref: '/courses',
              },
            },
          ],
        },
      });
    }

    if (pathname === '/auth/register' && req.method() === 'POST') {
      return jsonSuccess(
        route,
        {
          user: { id: 'stu-new', email: 'new.student@example.com', fullName: 'Aarav Student' },
          verificationRequired: true,
        },
        201,
      );
    }

    if (pathname === '/auth/login' && req.method() === 'POST') {
      const body = req.postDataJSON() as { email?: string };
      currentRole = body.email?.includes('admin') ? 'admin' : 'student';
      return jsonSuccess(route, {
        user: {
          id: currentRole === 'admin' ? 'admin-1' : 'stu-1',
          fullName: currentRole === 'admin' ? 'Super Admin' : 'Aarav Student',
          email: body.email ?? 'student@example.com',
          phone: '9876543210',
          status: 'ACTIVE',
          emailVerifiedAt: new Date().toISOString(),
          roles: [currentRole === 'admin' ? ROLE_CODES.SUPER_ADMIN : ROLE_CODES.STUDENT],
          permissions: currentRole === 'admin' ? Object.values(PERMISSIONS) : [],
          studentProfile:
            currentRole === 'student'
              ? { classGrade: 'Class 12', board: 'CBSE', academicSession: '2026-27' }
              : null,
        },
      });
    }

    if (pathname === '/auth/me') {
      if (currentRole === 'anon') {
        return route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ success: false, message: 'Unauthorized', code: 'UNAUTHORIZED' }),
        });
      }
      return jsonSuccess(route, {
        user: {
          id: currentRole === 'admin' ? 'admin-1' : 'stu-1',
          fullName: currentRole === 'admin' ? 'Super Admin' : 'Aarav Student',
          email: currentRole === 'admin' ? 'admin@example.com' : 'student@example.com',
          phone: '9876543210',
          status: 'ACTIVE',
          emailVerifiedAt: new Date().toISOString(),
          roles: [currentRole === 'admin' ? ROLE_CODES.SUPER_ADMIN : ROLE_CODES.STUDENT],
          permissions: currentRole === 'admin' ? Object.values(PERMISSIONS) : [],
          studentProfile:
            currentRole === 'student'
              ? { classGrade: 'Class 12', board: 'CBSE', academicSession: '2026-27' }
              : null,
        },
      });
    }

    if (pathname === '/notifications') {
      return jsonSuccess(route, { items: [], unreadCount: 1 }, 200, {
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 1,
      });
    }

    if (pathname === '/student/overview') {
      return jsonSuccess(route, {
        coursesSummary: {
          totalEnrolled: 1,
          inProgress: 1,
          completed: 0,
          items: [
            {
              enrollmentId: 'enr-1',
              courseId: 'c1',
              title: 'Physics Mechanics Course',
              slug: 'physics-mechanics',
              thumbnailUrl: null,
              progressPercent: 50,
              completedLessons: 1,
              totalLessons: 2,
              expiresAt: null,
            },
          ],
        },
        examsSummary: {
          enrolledTestSeries: 1,
          testsAttempted: 1,
          averageScorePercent: 85,
          bestScorePercent: 85,
          overallAccuracyPercent: 90,
          scoreTrend: [
            {
              attemptId: 'att-1',
              testTitle: 'Mock Exam 1',
              percentageScore: 85,
              accuracyPercent: 90,
              submittedAt: new Date().toISOString(),
            },
          ],
        },
        recentResults: [],
        upcomingExams: [],
        recentNotifications: [],
        unreadNotificationCount: 1,
        certificatesCount: 0,
        ordersCount: 1,
      });
    }

    if (pathname === '/public/courses') {
      return jsonSuccess(
        route,
        [
          {
            id: 'c1',
            title: 'Physics Mechanics Course',
            slug: 'physics-mechanics',
            shortDescription: 'Complete Newton laws & kinematics.',
            thumbnailUrl: null,
            pricingType: 'FREE',
            regularPrice: 0,
            salePrice: null,
            currency: 'INR',
            status: 'PUBLISHED',
            moduleCount: 1,
            lessonCount: 1,
            enrollmentCount: 15,
            difficulty: 'INTERMEDIATE',
            language: 'English',
            category: { id: 'cat-1', name: 'Physics', slug: 'physics' },
            subcategory: null,
            instructor: { id: 'inst-1', fullName: 'Dr. Verma', headline: 'Physics' },
            updatedAt: new Date().toISOString(),
          },
        ],
        200,
        { page: 1, limit: 12, total: 1, totalPages: 1 },
      );
    }

    if (pathname === '/public/courses/physics-mechanics') {
      return jsonSuccess(route, {
        id: 'c1',
        title: 'Physics Mechanics Course',
        slug: 'physics-mechanics',
        shortDescription: 'Complete Newton laws & kinematics.',
        fullDescription: '<p>Full syllabus</p>',
        thumbnailUrl: null,
        featuredImageUrl: null,
        previewVideoUrl: null,
        pricingType: 'FREE',
        regularPrice: 0,
        salePrice: null,
        discountPercentage: null,
        taxPercentage: 0,
        currency: 'INR',
        status: 'PUBLISHED',
        moduleCount: 1,
        lessonCount: 1,
        enrollmentCount: 15,
        difficulty: 'INTERMEDIATE',
        language: 'English',
        durationText: '4 Weeks',
        validityDays: 365,
        certificateEnabled: true,
        requirements: [],
        learningOutcomes: ['Master Laws of Motion'],
        whatStudentsWillLearn: [],
        syllabus: [],
        faqs: [],
        tags: [],
        category: { id: 'cat-1', name: 'Physics', slug: 'physics' },
        subcategory: null,
        instructor: { id: 'inst-1', fullName: 'Dr. Verma', headline: 'Physics' },
        modules: [
          {
            id: 'mod-1',
            courseId: 'c1',
            title: 'Module 1: Kinematics',
            description: null,
            displayOrder: 0,
            lessons: [
              {
                id: 'les-1',
                moduleId: 'mod-1',
                title: '1D Motion Basics',
                lessonType: 'TEXT',
                durationSeconds: 300,
                isFreePreview: true,
                isMandatory: true,
                allowDownload: false,
                displayOrder: 0,
                availableFrom: null,
                resources: [],
              },
            ],
          },
        ],
        updatedAt: new Date().toISOString(),
      });
    }

    if (pathname === '/student/courses/c1/enroll' && req.method() === 'POST') {
      return jsonSuccess(route, { enrollmentId: 'enr-1', status: 'ACTIVE' }, 201);
    }

    if (pathname === '/student/courses/physics-mechanics/learn') {
      return jsonSuccess(route, {
        course: {
          id: 'c1',
          title: 'Physics Mechanics Course',
          slug: 'physics-mechanics',
          modules: [
            {
              id: 'mod-1',
              courseId: 'c1',
              title: 'Module 1: Kinematics',
              description: null,
              displayOrder: 0,
              lessons: [
                {
                  id: 'les-1',
                  moduleId: 'mod-1',
                  title: '1D Motion Basics',
                  lessonType: 'TEXT',
                  textContent: '<p>Velocity is rate of change of displacement.</p>',
                  videoProvider: null,
                  videoReference: null,
                  durationSeconds: 300,
                  isFreePreview: true,
                  isMandatory: true,
                  allowDownload: false,
                  displayOrder: 0,
                  availableFrom: null,
                  resources: [],
                  isCompleted: false,
                  watchedSeconds: 0,
                },
              ],
            },
          ],
        },
        enrollment: { id: 'enr-1', progressPercent: 0, status: 'ACTIVE' },
        completedLessonIds: [],
      });
    }

    if (pathname.startsWith('/student/courses/c1/lessons/') && req.method() === 'POST') {
      return jsonSuccess(route, { progressPercent: 100, completedLessonIds: ['les-1'] });
    }

    if (pathname === '/student/exams/attempts/att-live' && req.method() === 'GET') {
      return jsonSuccess(route, {
        attemptId: 'att-live',
        attemptNumber: 1,
        status: 'IN_PROGRESS',
        startedAt: new Date().toISOString(),
        serverDeadline: new Date(Date.now() + 900_000).toISOString(),
        remainingSeconds: 900,
        test: {
          id: 't1',
          title: 'JEE Mock Physics Paper 1',
          slug: 'jee-mock-physics-1',
          durationMinutes: 15,
          maximumMarks: 4,
          questionsPerPage: 1,
          allowAnswerChange: true,
          allowMarkForReview: true,
          instructions: null,
        },
        questions: [
          {
            questionId: 'q1',
            questionType: 'SINGLE_MCQ',
            questionText: 'What is the SI unit of Force?',
            imageUrl: null,
            passageText: null,
            marks: 4,
            negativeMarks: 1,
            options: [
              { optionKey: 'A', optionText: 'Newton', imageUrl: null },
              { optionKey: 'B', optionText: 'Joule', imageUrl: null },
            ],
          },
        ],
        answers: [],
      });
    }

    if (pathname === '/student/exams/attempts/att-live/answer' && req.method() === 'PATCH') {
      return jsonSuccess(route, { saved: true });
    }

    if (pathname === '/student/exams/attempts/att-live/submit' && req.method() === 'POST') {
      return jsonSuccess(route, { attemptId: 'att-live', status: 'EVALUATED' });
    }

    if (pathname === '/student/exams/attempts/att-live/result') {
      return jsonSuccess(route, {
        attemptId: 'att-live',
        testId: 't1',
        testTitle: 'JEE Mock Physics Paper 1',
        status: 'EVALUATED',
        resultPublished: true,
        resultPublishAt: null,
        submittedAt: new Date().toISOString(),
        result: {
          totalQuestions: 1,
          correctCount: 1,
          incorrectCount: 0,
          unattemptedCount: 0,
          totalMarks: 4,
          marksObtained: 4,
          accuracyPercent: 100,
          percentageScore: 100,
          timeTakenSeconds: 12,
          rank: 1,
          isPassed: true,
          subjectBreakdown: [],
          topicBreakdown: [],
        },
        questionReviews: [],
      });
    }

    if (pathname === '/student/checkout/quote') {
      return jsonSuccess(route, {
        productType: 'TEST_SERIES',
        productId: 'ts-1',
        title: 'JEE Complete Test Series',
        subtotalAmount: 1000,
        discountAmount: 0,
        taxPercentage: 0,
        taxAmount: 0,
        totalAmount: 1000,
        currency: 'INR',
      });
    }

    if (pathname === '/public/payment-gateways') {
      return jsonSuccess(route, [
        { provider: 'RAZORPAY', isLiveMode: false, displayOrder: 1 },
        { provider: 'PHONEPE', isLiveMode: false, displayOrder: 2 },
      ]);
    }

    if (pathname === '/student/checkout/coupons/validate') {
      return jsonSuccess(route, {
        valid: true,
        couponId: 'coup-1',
        code: 'SAVE20',
        discountAmount: 200,
        subtotalAmount: 1000,
        taxAmount: 0,
        totalAmount: 800,
        currency: 'INR',
      });
    }

    if (pathname === '/student/checkout/orders' && req.method() === 'POST') {
      return jsonSuccess(
        route,
        {
          id: 'ord-1',
          orderNumber: 'ORD-E2E-1',
          userId: 'stu-1',
          couponCode: 'SAVE20',
          subtotalAmount: 1000,
          discountAmount: 200,
          taxAmount: 0,
          totalAmount: 800,
          currency: 'INR',
          status: 'PENDING',
          paidAt: null,
          createdAt: new Date().toISOString(),
          items: [],
          payments: [],
        },
        201,
      );
    }

    if (pathname === '/student/checkout/orders/ord-1/initiate' && req.method() === 'POST') {
      return jsonSuccess(
        route,
        {
          paymentId: 'pay-e2e-1',
          orderId: 'ord-1',
          orderNumber: 'ORD-E2E-1',
          provider: 'PHONEPE',
          amount: 800,
          currency: 'INR',
          isLiveMode: false,
          checkoutMode: 'SDK_POPUP',
        },
        201,
      );
    }

    if (pathname === '/student/checkout/payments/pay-e2e-1/verify') {
      return jsonSuccess(route, {
        verified: true,
        status: 'SUCCESS',
        order: {
          id: 'ord-1',
          orderNumber: 'ORD-E2E-1',
          userId: 'stu-1',
          couponCode: 'SAVE20',
          subtotalAmount: 1000,
          discountAmount: 200,
          taxAmount: 0,
          totalAmount: 800,
          currency: 'INR',
          status: 'PAID',
          paidAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          items: [
            {
              id: 'oi-1',
              productType: 'TEST_SERIES',
              productId: 'ts-1',
              title: 'JEE Complete Test Series',
              unitPrice: 1000,
              taxAmount: 0,
              totalPrice: 800,
            },
          ],
          payments: [],
        },
      });
    }

    if (pathname === '/admin/dashboard/overview') {
      return jsonSuccess(route, {
        metrics: {
          totalStudents: 120,
          activeStudents: 110,
          totalCourses: 12,
          publishedCourses: 10,
          totalTestSeries: 5,
          totalExamAttempts: 340,
          totalRevenue: 85000,
          monthlyRevenue: 15000,
          todayRegistrations: 4,
        },
        charts: { dailyActivity: [] },
        recentTransactions: [],
        recentStudents: [],
        popularCourses: [],
        popularTestSeries: [],
      });
    }

    if (pathname === '/admin/payment-gateways') {
      return jsonSuccess(route, [
        {
          provider: 'RAZORPAY',
          isEnabled: true,
          isLiveMode: false,
          displayOrder: 1,
          updatedAt: null,
          credentialsPreview: { keyId: 'rzp_test_1', keySecret: true, webhookSecret: false },
        },
        {
          provider: 'PHONEPE',
          isEnabled: false,
          isLiveMode: false,
          displayOrder: 2,
          updatedAt: null,
          credentialsPreview: { merchantId: '', saltKey: false, saltIndex: '1' },
        },
      ]);
    }

    return jsonSuccess(route, []);
  });
}

test.describe('Phase 10 Core LMS, Exam, Checkout & Admin E2E Browser Journeys', () => {
  test('student registers, logs in, and views Student Dashboard overview', async ({ page }) => {
    await setupApiMocks(page, 'anon');

    await page.goto('/register');
    await page.getByLabel(/Full Name/i).fill('Aarav Student');
    await page.getByLabel(/Email Address/i).fill('new.student@example.com');
    await page.getByLabel(/Phone Number/i).fill('9876543210');
    await page.getByLabel(/Class \/ Grade/i).fill('Class 12');
    await page.getByLabel(/Academic Session/i).fill('2026-27');
    await page.getByLabel(/Board \/ Exam Track/i).fill('CBSE');
    await page.locator('#password').fill('StrongPass@123');
    await page.locator('#confirmPassword').fill('StrongPass@123');
    await page.getByRole('checkbox').check();
    await page.getByRole('button', { name: /Create Account|Register/i }).click();
    await expect(page.getByText(/new\.student@example\.com/i)).toBeVisible();

    await page.goto('/login');
    await page.getByLabel(/Email Address/i).fill('student@example.com');
    await page.getByLabel(/Password/i).fill('StrongPass@123');
    await page.getByRole('button', { name: /Sign In/i }).click();

    await expect(page).toHaveURL(/\/student\/dashboard/);
    await expect(page.getByText('Physics Mechanics Course')).toBeVisible();
  });

  test('student browses courses catalog, views enrolled courses, and completes a lesson', async ({
    page,
  }) => {
    await setupApiMocks(page, 'student');

    await page.goto('/courses');
    await expect(page.getByText('Physics Mechanics Course')).toBeVisible();
    await expect(page.getByRole('link', { name: /View Course/i }).first()).toHaveAttribute(
      'href',
      '/courses/physics-mechanics',
    );

    await page.goto('/student/courses/physics-mechanics');
    await expect(page.getByRole('heading', { name: '1D Motion Basics' })).toBeVisible();
    await page.getByRole('button', { name: /Mark.*Complete/i }).click();
  });

  test('student applies coupon on paid checkout and verifies order confirmation', async ({ page }) => {
    await setupApiMocks(page, 'student');

    await page.goto('/checkout?type=TEST_SERIES&id=ts-1');
    await expect(page.getByText('JEE Complete Test Series')).toBeVisible();

    await page.getByPlaceholder(/Enter coupon code/i).fill('SAVE20');
    await page.getByRole('button', { name: /^Apply$/i }).click();
    await expect(page.getByText(/SAVE20/)).toBeVisible();
    await expect(page.getByRole('button', { name: /Pay INR 800\.00/i })).toBeVisible();

    await page.getByRole('button', { name: /Pay INR 800\.00/i }).click();
    await expect(page).toHaveURL(/\/checkout\/status\?paymentId=pay-e2e-1/);
    await expect(page.getByText('Payment Confirmed')).toBeVisible();
  });

  test('student completes online examination and views evaluated score analytics', async ({
    page,
  }) => {
    await setupApiMocks(page, 'student');

    await page.goto('/student/exams/att-live');
    await expect(page.getByText('JEE Mock Physics Paper 1')).toBeVisible();
    await expect(page.getByText('What is the SI unit of Force?')).toBeVisible();

    await page.getByText('Newton').click();
    await page.getByRole('button', { name: /Submit Exam/i }).click();
    await page.getByRole('button', { name: /Confirm Submit/i }).click();

    await expect(page).toHaveURL(/\/student\/exams\/results\/att-live/);
    await expect(page.getByText('JEE Mock Physics Paper 1')).toBeVisible();
  });

  test('admin logs in and navigates overview, courses, pages, tests, and payment gateways', async ({
    page,
  }) => {
    await setupApiMocks(page, 'anon');

    await page.goto('/admin/login');
    await page.getByLabel(/Email Address/i).fill('admin@example.com');
    await page.getByLabel(/Password/i).fill('Admin@123456ChangeMe!');
    await page.getByRole('button', { name: /Sign In|Login/i }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await page.goto('/admin/courses');
    await expect(page.getByRole('heading', { name: /Course Management/i })).toBeVisible();
    await page.goto('/admin/pages');
    await expect(page.getByRole('heading', { name: /Pages/i })).toBeVisible();
    await page.goto('/admin/payment-gateways');
    await expect(page.getByText('Razorpay Configuration')).toBeVisible();
    await page.getByRole('button', { name: /PhonePe PG/i }).click();
    await expect(page.getByText('PhonePe PG Configuration')).toBeVisible();
  });
});
