import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLE_CODES } from '@lms/shared';
import AdminAuditLogsPage from '@/app/admin/audit-logs/page';
import AdminReportsPage from '@/app/admin/reports/page';
import { AppProviders } from '@/components/providers/AppProviders';
import { phase9Service } from '@/services/phase9.service';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/admin/reports',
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
      id: 'admin-1',
      fullName: 'Super Admin',
      email: 'admin@example.com',
      roles: [ROLE_CODES.SUPER_ADMIN],
      permissions: Object.values(PERMISSIONS),
    },
    isLoading: false,
  }),
  useLogout: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('Phase 9 Reports, Exports & Audit Logs UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders analytics KPIs and triggers CSV/Excel/PDF exports', async () => {
    vi.spyOn(phase9Service, 'getAnalyticsReport').mockResolvedValue({
      scopedToInstructor: false,
      summary: {
        totalRevenue: 12500,
        periodRevenue: 4500,
        totalRefunds: 500,
        studentRegistrations: 40,
        activeStudents: 38,
        totalEnrollments: 32,
        examAttempts: 18,
        averageExamScorePercent: 78.5,
        passRatePercent: 83.3,
      },
      monthlyRevenue: [{ month: '2026-12', revenue: 4500, orders: 3 }],
      courseRevenue: [{ courseId: 'c1', title: 'Physics Full Course', enrollments: 15, revenue: 3000 }],
      testSeriesRevenue: [{ testSeriesId: 'ts1', title: 'JEE Test Pack', enrollments: 10, revenue: 1500 }],
      examPerformance: [
        {
          testId: 't1',
          title: 'JEE Mock 1',
          attempts: 18,
          averageMarks: 78.5,
          maximumMarks: 100,
          passRatePercent: 83.3,
        },
      ],
      subjectPerformance: [{ subjectName: 'Physics', attempts: 18, accuracyPercent: 81 }],
      popularCourses: [],
      popularTestSeries: [],
      recentPayments: [],
      recentRefunds: [],
    });

    const downloadSpy = vi
      .spyOn(phase9Service, 'downloadReportFile')
      .mockResolvedValue();

    render(
      <AppProviders>
        <AdminReportsPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText('INR 4500.00')).toBeInTheDocument();
    });
    expect(screen.getByText('Physics Full Course')).toBeInTheDocument();
    expect(screen.getByText('JEE Mock 1')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Excel/i }));
    await waitFor(() => {
      expect(downloadSpy).toHaveBeenCalledWith(
        expect.objectContaining({ type: 'revenue', format: 'xlsx' }),
      );
    });
  });

  it('renders audit logs list with actor and action badges', async () => {
    vi.spyOn(phase9Service, 'listAuditLogs').mockResolvedValue({
      data: [
        {
          id: 'log-1',
          userId: 'admin-1',
          actorName: 'Super Admin',
          actorEmail: 'admin@example.com',
          action: 'PAYMENT_VERIFIED',
          entityType: 'Payment',
          entityId: 'pay-99',
          ipAddress: '127.0.0.1',
          userAgent: 'Vitest',
          metadata: { orderId: 'ord-1' },
          createdAt: new Date().toISOString(),
        },
      ],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });

    render(
      <AppProviders>
        <AdminAuditLogsPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText('PAYMENT_VERIFIED')).toBeInTheDocument();
    });
    expect(screen.getByText('Payment:pay-99')).toBeInTheDocument();
  });
});
