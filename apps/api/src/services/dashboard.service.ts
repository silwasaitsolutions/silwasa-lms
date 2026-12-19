import type { AdminDashboardOverview } from '@lms/shared';
import { dashboardRepository } from '../repositories/dashboard.repository.js';

function formatDayKey(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export class DashboardService {
  async getOverview(): Promise<AdminDashboardOverview> {
    const raw = await dashboardRepository.getOverviewData();

    const dayBuckets = new Map<
      string,
      { registrations: number; enrollments: number; examAttempts: number; revenue: number }
    >();

    for (let i = 0; i < 7; i += 1) {
      const d = new Date(raw.sevenDaysAgo);
      d.setDate(d.getDate() + i);
      dayBuckets.set(formatDayKey(d), {
        registrations: 0,
        enrollments: 0,
        examAttempts: 0,
        revenue: 0,
      });
    }

    for (const u of raw.recentUsersForChart) {
      const bucket = dayBuckets.get(formatDayKey(u.createdAt));
      if (bucket) bucket.registrations += 1;
    }
    for (const e of raw.recentEnrollmentsForChart) {
      const bucket = dayBuckets.get(formatDayKey(e.enrolledAt));
      if (bucket) bucket.enrollments += 1;
    }
    for (const a of raw.recentAttemptsForChart) {
      const bucket = dayBuckets.get(formatDayKey(a.createdAt));
      if (bucket) bucket.examAttempts += 1;
    }
    for (const o of raw.recentPaidOrdersForChart) {
      if (!o.paidAt) continue;
      const bucket = dayBuckets.get(formatDayKey(o.paidAt));
      if (bucket) bucket.revenue += Number(o.totalAmount);
    }

    return {
      metrics: {
        totalStudents: raw.totalStudents,
        activeStudents: raw.activeStudents,
        totalCourses: raw.totalCourses,
        publishedCourses: raw.publishedCourses,
        totalTestSeries: raw.totalTestSeries,
        totalExamAttempts: raw.totalExamAttempts,
        totalRevenue: raw.totalRevenue,
        monthlyRevenue: raw.monthlyRevenue,
        todayRegistrations: raw.todayRegistrations,
      },
      charts: {
        dailyActivity: Array.from(dayBuckets.entries()).map(([date, stats]) => ({
          date,
          ...stats,
        })),
      },
      recentTransactions: raw.recentOrders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        studentName: o.user.fullName,
        totalAmount: Number(o.totalAmount),
        currency: o.currency,
        status: o.status,
        createdAt: o.createdAt.toISOString(),
      })),
      recentStudents: raw.recentStudents.map((s) => ({
        id: s.id,
        fullName: s.fullName,
        email: s.email,
        status: s.status,
        createdAt: s.createdAt.toISOString(),
      })),
      popularCourses: raw.popularCourses.map((c) => ({
        id: c.id,
        title: c.title,
        slug: c.slug,
        enrollmentCount: c._count.enrollments,
      })),
      popularTestSeries: raw.popularTestSeries.map((t) => ({
        id: t.id,
        title: t.title,
        slug: t.slug,
        enrollmentCount: t._count.enrollments,
      })),
    };
  }
}

export const dashboardService = new DashboardService();
