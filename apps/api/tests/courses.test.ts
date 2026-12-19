import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLE_CODES } from '@lms/shared';
import { createApp } from '../src/app.js';
import { auditRepository } from '../src/repositories/audit.repository.js';
import { authRepository, type UserWithAuthContext } from '../src/repositories/auth.repository.js';
import { courseRepository, type CourseDetailRecord } from '../src/repositories/course.repository.js';
import { taxonomyRepository } from '../src/repositories/taxonomy.repository.js';
import { emailDispatchService } from '../src/services/emailDispatch.service.js';
import { signAccessToken } from '../src/utils/jwt.js';

function makeUser(roleCode: string, id = 'user-1'): UserWithAuthContext {
  return {
    id,
    fullName: roleCode === ROLE_CODES.SUPER_ADMIN ? 'Super Admin' : 'Student User',
    email: `${roleCode.toLowerCase()}@example.com`,
    phone: null,
    passwordHash: 'hash',
    avatarUrl: null,
    status: 'ACTIVE',
    emailVerifiedAt: new Date(),
    lastLoginAt: new Date(),
    failedLoginAttempts: 0,
    lockedUntil: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    studentProfile: null,
    roles: [
      {
        id: 'ur-1',
        userId: id,
        roleId: 'role-1',
        createdAt: new Date(),
        role: {
          id: 'role-1',
          code: roleCode,
          name: roleCode,
          description: null,
          isSystem: true,
          createdAt: new Date(),
          updatedAt: new Date(),
          permissions: [],
        },
      },
    ],
  };
}

function mockAuth(roleCode: string) {
  const user = makeUser(roleCode, roleCode === ROLE_CODES.SUPER_ADMIN ? 'admin-1' : 'student-1');
  const accessToken = signAccessToken(user.id, `sess-${user.id}`);
  vi.spyOn(authRepository, 'findSessionById').mockResolvedValue({
    id: `sess-${user.id}`,
    userId: user.id,
    refreshTokenHash: 'hash',
    userAgent: null,
    ipAddress: null,
    expiresAt: new Date(Date.now() + 60_000),
    revokedAt: null,
    createdAt: new Date(),
  });
  vi.spyOn(authRepository, 'findUserById').mockResolvedValue(user);
  return {
    user,
    cookies: [`lms_access_token=${accessToken}`, 'lms_csrf_token=csrf-test-token'],
    csrf: 'csrf-test-token',
  };
}

function makeCourseDetail(overrides?: Partial<CourseDetailRecord>): CourseDetailRecord {
  return {
    id: 'course-1',
    title: 'Physics Foundation',
    slug: 'physics-foundation',
    shortDescription: 'Core physics concepts',
    fullDescription: '<p>Full syllabus</p>',
    featuredImageUrl: null,
    thumbnailUrl: null,
    previewVideoUrl: null,
    instructorId: null,
    categoryId: 'cat-1',
    subcategoryId: null,
    classGrade: 'Class 12',
    academicSession: '2026-27',
    language: 'English',
    difficulty: 'BEGINNER',
    durationText: '12 hours',
    validityDays: 180,
    requirements: [],
    learningOutcomes: [],
    whatStudentsWillLearn: [],
    syllabus: [],
    faqs: [],
    tags: [],
    pricingType: 'FREE',
    regularPrice: 0 as never,
    salePrice: null,
    discountPercentage: null,
    taxPercentage: 0 as never,
    currency: 'INR',
    certificateEnabled: false,
    certificateTemplateId: null,
    seoTitle: null,
    metaDescription: null,
    metaKeywords: null,
    status: 'PUBLISHED',
    publishedAt: new Date(),
    createdAt: new Date(),
    updatedAt: new Date(),
    deletedAt: null,
    category: { id: 'cat-1', name: 'Science', slug: 'science' },
    subcategory: null,
    instructor: null,
    _count: { enrollments: 5 },
    modules: [
      {
        id: 'mod-1',
        courseId: 'course-1',
        title: 'Module 1',
        description: null,
        displayOrder: 0,
        createdAt: new Date(),
        updatedAt: new Date(),
        lessons: [
          {
            id: 'les-1',
            moduleId: 'mod-1',
            title: 'Free Intro',
            description: null,
            lessonType: 'VIDEO',
            videoProvider: 'YOUTUBE',
            videoReference: 'https://youtube.com/watch?v=intro',
            textContent: null,
            durationSeconds: 300,
            displayOrder: 0,
            isFreePreview: true,
            isMandatory: true,
            allowDownload: false,
            availableFrom: null,
            linkedTestId: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            resources: [],
          },
          {
            id: 'les-2',
            moduleId: 'mod-1',
            title: 'Private Deep Dive',
            description: null,
            lessonType: 'VIDEO',
            videoProvider: 'SELF_HOSTED',
            videoReference: 'https://private-storage.local/secret.mp4',
            textContent: '<p>Secret lesson notes</p>',
            durationSeconds: 900,
            displayOrder: 1,
            isFreePreview: false,
            isMandatory: true,
            allowDownload: false,
            availableFrom: null,
            linkedTestId: null,
            createdAt: new Date(),
            updatedAt: new Date(),
            resources: [
              {
                id: 'res-1',
                lessonId: 'les-2',
                title: 'Secret Sheet',
                fileUrl: 'https://private-storage.local/sheet.pdf',
                mimeType: 'application/pdf',
                fileSize: 1024,
                isDownloadable: true,
                createdAt: new Date(),
              },
            ],
          },
        ],
      },
    ],
    ...overrides,
  };
}

describe('Phase 4 Course Management, Taxonomy & Student Enrollment API', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(auditRepository, 'createLog').mockResolvedValue({} as never);
    vi.spyOn(emailDispatchService, 'queueEmail').mockResolvedValue();
  });

  it('prevents deleting categories actively assigned without reassignment', async () => {
    const { cookies, csrf } = mockAuth(ROLE_CODES.SUPER_ADMIN);
    vi.spyOn(taxonomyRepository, 'findCategoryById').mockResolvedValueOnce({
      id: 'cat-1',
      name: 'Science',
      slug: 'science',
      targetType: 'COURSE',
      description: null,
      imageUrl: null,
      icon: null,
      parentId: null,
      displayOrder: 0,
      isActive: true,
      seoTitle: null,
      metaDescription: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
      _count: {
        courses: 3,
        subCourses: 0,
        testSeries: 0,
        subTestSeries: 0,
        children: 0,
      },
    });

    const app = createApp();
    const res = await request(app)
      .delete('/api/v1/admin/categories/cat-1')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf);

    expect(res.status).toBe(400);
    expect(res.body.code).toBe('CATEGORY_IN_USE');
  });

  it('never leaks private lesson video URLs or resources on public course detail', async () => {
    vi.spyOn(courseRepository, 'findPublishedBySlug').mockResolvedValueOnce(makeCourseDetail());

    const app = createApp();
    const res = await request(app).get('/api/v1/public/courses/physics-foundation');

    expect(res.status).toBe(200);
    const lessons = res.body.data.modules[0].lessons;
    expect(lessons[0].videoReference).toBe('https://youtube.com/watch?v=intro');
    expect(lessons[1].videoReference).toBeNull();
    expect(lessons[1].textContent).toBeNull();
    expect(lessons[1].resources).toEqual([]);
  });

  it('allows free enrollment, rejects free enrollment on paid courses, and enforces expiry + progress', async () => {
    const { cookies, csrf, user } = mockAuth(ROLE_CODES.STUDENT);
    const app = createApp();

    vi.spyOn(authRepository, 'getSettingValue').mockResolvedValue(true);

    // Paid course cannot be free-enrolled
    vi.spyOn(courseRepository, 'findById').mockResolvedValueOnce(
      makeCourseDetail({ id: 'course-paid', pricingType: 'PAID', regularPrice: 999 as never }),
    );
    const paidRes = await request(app)
      .post('/api/v1/student/courses/course-paid/enroll')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf);
    expect(paidRes.status).toBe(400);
    expect(paidRes.body.code).toBe('PAID_COURSE_REQUIRES_PAYMENT');

    // Free course enrollment succeeds
    vi.spyOn(courseRepository, 'findById').mockResolvedValueOnce(makeCourseDetail());
    vi.spyOn(courseRepository, 'findEnrollment').mockResolvedValueOnce(null);
    vi.spyOn(courseRepository, 'upsertFreeEnrollment').mockResolvedValueOnce({
      id: 'enr-1',
      userId: user.id,
      courseId: 'course-1',
      orderId: null,
      status: 'ACTIVE',
      progressPercent: 0 as never,
      enrolledAt: new Date(),
      expiresAt: new Date(Date.now() + 86400_000),
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const freeRes = await request(app)
      .post('/api/v1/student/courses/course-1/enroll')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf);
    expect(freeRes.status).toBe(201);
    expect(freeRes.body.data.status).toBe('ACTIVE');

    // Expired enrollment blocks course player
    vi.spyOn(courseRepository, 'findPublishedBySlug').mockResolvedValueOnce(makeCourseDetail());
    vi.spyOn(courseRepository, 'findEnrollment').mockResolvedValueOnce({
      id: 'enr-1',
      userId: user.id,
      courseId: 'course-1',
      orderId: null,
      status: 'ACTIVE',
      progressPercent: 50 as never,
      enrolledAt: new Date(Date.now() - 10_000_000),
      expiresAt: new Date(Date.now() - 1000),
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      lessonProgress: [],
    });
    vi.spyOn(courseRepository, 'updateEnrollmentStatus').mockResolvedValueOnce({} as never);

    const expiredPlayerRes = await request(app)
      .get('/api/v1/student/courses/physics-foundation/learn')
      .set('Cookie', cookies);
    expect(expiredPlayerRes.status).toBe(403);
    expect(expiredPlayerRes.body.code).toBe('ENROLLMENT_EXPIRED');

    // Lesson progress updates completion percentage
    vi.spyOn(courseRepository, 'findEnrollment').mockResolvedValueOnce({
      id: 'enr-1',
      userId: user.id,
      courseId: 'course-1',
      orderId: null,
      status: 'ACTIVE',
      progressPercent: 0 as never,
      enrolledAt: new Date(),
      expiresAt: new Date(Date.now() + 86400_000),
      completedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      lessonProgress: [],
    });
    vi.spyOn(courseRepository, 'findLessonById').mockResolvedValueOnce({
      id: 'les-1',
      moduleId: 'mod-1',
      module: { course: { id: 'course-1', instructorId: null, deletedAt: null } },
    } as never);
    vi.spyOn(courseRepository, 'recordLessonProgressAndRecalculate').mockResolvedValueOnce({
      progressPercent: 50,
      completedAt: null,
      completedLessonIds: ['les-1'],
    });

    const progRes = await request(app)
      .post('/api/v1/student/courses/course-1/lessons/les-1/progress')
      .set('Cookie', cookies)
      .set('X-CSRF-Token', csrf)
      .send({ isCompleted: true, watchedSeconds: 300 });
    expect(progRes.status).toBe(200);
    expect(progRes.body.data.progressPercent).toBe(50);
  });
});
