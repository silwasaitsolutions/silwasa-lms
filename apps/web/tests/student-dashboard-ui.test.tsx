import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLE_CODES } from '@lms/shared';
import StudentCertificatesPage from '@/app/student/certificates/page';
import StudentDashboardPage from '@/app/student/dashboard/page';
import { AppProviders } from '@/components/providers/AppProviders';
import { communicationsService } from '@/services/communications.service';
import { studentPortalService } from '@/services/studentPortal.service';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/student/dashboard',
}));

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 240 }}>{children}</div>
    ),
  };
});

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    data: {
      id: 'stu-1',
      fullName: 'Aarav Student',
      email: 'aarav@example.com',
      roles: [ROLE_CODES.STUDENT],
      permissions: [],
      studentProfile: {
        classGrade: 'Class 12',
        board: 'CBSE',
        academicSession: '2026-27',
      },
    },
    isLoading: false,
  }),
  useLogout: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('Phase 8 Full Student Dashboard & Certificates UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(communicationsService, 'listMyNotifications').mockResolvedValue({
      data: { items: [], unreadCount: 2 },
      meta: { page: 1, limit: 1, total: 0, totalPages: 1 },
    });
  });

  afterEach(() => {
    cleanup();
  });

  it('renders database-driven overview KPIs, progress bars, and notifications', async () => {
    vi.spyOn(studentPortalService, 'getOverview').mockResolvedValue({
      coursesSummary: {
        totalEnrolled: 3,
        inProgress: 2,
        completed: 1,
        items: [
          {
            enrollmentId: 'enr-1',
            courseId: 'c1',
            title: 'Physics Mechanics Mastery',
            slug: 'physics-mechanics-mastery',
            thumbnailUrl: null,
            progressPercent: 75,
            completedLessons: 6,
            totalLessons: 8,
            expiresAt: null,
          },
        ],
      },
      examsSummary: {
        enrolledTestSeries: 2,
        testsAttempted: 4,
        averageScorePercent: 82.5,
        bestScorePercent: 94,
        overallAccuracyPercent: 88,
        scoreTrend: [
          {
            attemptId: 'att-1',
            testTitle: 'Mock 1',
            percentageScore: 82.5,
            accuracyPercent: 88,
            submittedAt: new Date().toISOString(),
          },
        ],
      },
      recentResults: [
        {
          attemptId: 'att-1',
          testId: 't1',
          testTitle: 'JEE Optics Mock',
          marksObtained: 82.5,
          totalMarks: 100,
          percentageScore: 82.5,
          accuracyPercent: 88,
          rank: 3,
          isPassed: true,
          submittedAt: new Date().toISOString(),
        },
      ],
      upcomingExams: [],
      recentNotifications: [
        {
          id: 'n1',
          userId: 'stu-1',
          title: 'Mock Scheduled',
          message: 'Starts Sunday 10 AM',
          type: 'ANNOUNCEMENT',
          linkUrl: '/student/exams',
          isRead: false,
          readAt: null,
          createdAt: new Date().toISOString(),
        },
      ],
      unreadNotificationCount: 1,
      certificatesCount: 1,
      ordersCount: 2,
    });

    render(
      <AppProviders>
        <StudentDashboardPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText('Physics Mechanics Mastery')).toBeInTheDocument();
    });
    expect(screen.getByText('JEE Optics Mock')).toBeInTheDocument();
    expect(screen.getByText('Mock Scheduled')).toBeInTheDocument();
    expect(screen.getByText('6 / 8 lessons completed')).toBeInTheDocument();
  });

  it('lists eligible courses and triggers certificate claim cleanly', async () => {
    vi.spyOn(studentPortalService, 'listCertificates').mockResolvedValue({
      issued: [],
      eligibleCourses: [
        {
          courseId: 'c-done',
          courseTitle: 'Full Stack Next.js',
          courseSlug: 'full-stack-nextjs',
          completedAt: new Date().toISOString(),
        },
      ],
    });
    const claimSpy = vi
      .spyOn(studentPortalService, 'claimCourseCertificate')
      .mockResolvedValue({
        id: 'cert-1',
        certificateNumber: 'CERT-2026-XYZ123',
        title: 'Full Stack Next.js',
        itemType: 'COURSE',
        studentName: 'Aarav Student',
        templateName: 'Standard Completion Certificate',
        logoUrl: null,
        signatureUrl: null,
        backgroundUrl: null,
        issuedAt: new Date().toISOString(),
        expiresAt: null,
      });

    render(
      <AppProviders>
        <StudentCertificatesPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText('Full Stack Next.js')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Claim Certificate/i }));
    await waitFor(() => {
      expect(claimSpy).toHaveBeenCalledWith('c-done');
    });
    expect(screen.getByText('CERT-2026-XYZ123')).toBeInTheDocument();
  });
});
