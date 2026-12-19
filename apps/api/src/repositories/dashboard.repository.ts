import { ROLE_CODES } from '@lms/shared';
import { prisma } from '../config/database.js';

export class DashboardRepository {
  async getOverviewData() {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const sevenDaysAgo = new Date(startOfToday);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);

    const studentWhere = {
      deletedAt: null,
      roles: { some: { role: { code: ROLE_CODES.STUDENT } } },
    };

    const [
      totalStudents,
      activeStudents,
      todayRegistrations,
      totalCourses,
      publishedCourses,
      totalTestSeries,
      totalExamAttempts,
      totalRevenueAgg,
      monthlyRevenueAgg,
      recentOrders,
      recentStudents,
      popularCourses,
      popularTestSeries,
      recentUsersForChart,
      recentEnrollmentsForChart,
      recentAttemptsForChart,
      recentPaidOrdersForChart,
    ] = await Promise.all([
      prisma.user.count({ where: studentWhere }),
      prisma.user.count({ where: { ...studentWhere, status: 'ACTIVE' } }),
      prisma.user.count({
        where: { ...studentWhere, createdAt: { gte: startOfToday } },
      }),
      prisma.course.count({ where: { deletedAt: null } }),
      prisma.course.count({ where: { deletedAt: null, status: 'PUBLISHED' } }),
      prisma.testSeries.count({ where: { deletedAt: null } }),
      prisma.testAttempt.count(),
      prisma.order.aggregate({
        where: { status: 'PAID' },
        _sum: { totalAmount: true },
      }),
      prisma.order.aggregate({
        where: { status: 'PAID', paidAt: { gte: startOfMonth } },
        _sum: { totalAmount: true },
      }),
      prisma.order.findMany({
        take: 6,
        orderBy: { createdAt: 'desc' },
        include: {
          user: { select: { fullName: true } },
        },
      }),
      prisma.user.findMany({
        where: studentWhere,
        take: 6,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          fullName: true,
          email: true,
          status: true,
          createdAt: true,
        },
      }),
      prisma.course.findMany({
        where: { deletedAt: null },
        take: 5,
        orderBy: { enrollments: { _count: 'desc' } },
        select: {
          id: true,
          title: true,
          slug: true,
          _count: { select: { enrollments: true } },
        },
      }),
      prisma.testSeries.findMany({
        where: { deletedAt: null },
        take: 5,
        orderBy: { enrollments: { _count: 'desc' } },
        select: {
          id: true,
          title: true,
          slug: true,
          _count: { select: { enrollments: true } },
        },
      }),
      prisma.user.findMany({
        where: { ...studentWhere, createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
      prisma.courseEnrollment.findMany({
        where: { enrolledAt: { gte: sevenDaysAgo } },
        select: { enrolledAt: true },
      }),
      prisma.testAttempt.findMany({
        where: { createdAt: { gte: sevenDaysAgo } },
        select: { createdAt: true },
      }),
      prisma.order.findMany({
        where: { status: 'PAID', paidAt: { gte: sevenDaysAgo } },
        select: { paidAt: true, totalAmount: true },
      }),
    ]);

    return {
      totalStudents,
      activeStudents,
      todayRegistrations,
      totalCourses,
      publishedCourses,
      totalTestSeries,
      totalExamAttempts,
      totalRevenue: Number(totalRevenueAgg._sum.totalAmount ?? 0),
      monthlyRevenue: Number(monthlyRevenueAgg._sum.totalAmount ?? 0),
      recentOrders,
      recentStudents,
      popularCourses,
      popularTestSeries,
      recentUsersForChart,
      recentEnrollmentsForChart,
      recentAttemptsForChart,
      recentPaidOrdersForChart,
      sevenDaysAgo,
    };
  }
}

export const dashboardRepository = new DashboardRepository();
