import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import type {
  AdminAnalyticsReport,
  AuthUser,
  ReportDatasetType,
  ReportExportFormat,
} from '@lms/shared';
import { adminOperationsRepository } from '../repositories/adminOperations.repository.js';
import { resolveInstructorScope } from '../utils/instructorScope.js';

function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

function parseBoundaryDate(raw: string | undefined, endOfDay: boolean): Date | undefined {
  if (!raw || !raw.trim()) return undefined;
  const d = new Date(raw.trim());
  if (Number.isNaN(d.getTime())) return undefined;
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    if (endOfDay) {
      d.setUTCHours(23, 59, 59, 999);
    } else {
      d.setUTCHours(0, 0, 0, 0);
    }
  }
  return d;
}

function csvEscape(cell: unknown): string {
  const s = cell === null || cell === undefined ? '' : String(cell);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replaceAll('"', '""')}"`;
  }
  return s;
}

export class ReportsService {
  async getAnalyticsReport(
    actorUser: AuthUser,
    query: { startDate?: string; endDate?: string },
  ): Promise<AdminAnalyticsReport> {
    const startDate = parseBoundaryDate(query.startDate, false);
    const endDate = parseBoundaryDate(query.endDate, true);
    const instructorId = await resolveInstructorScope(actorUser);
    const scopedToInstructor = Boolean(instructorId);

    const raw = await adminOperationsRepository.getAnalyticsRawData({
      startDate,
      endDate,
      instructorId,
    });

    const ownedCourseIds = new Set(raw.allCourses.map((c) => c.id));
    const ownedTsIds = new Set(raw.allTestSeries.map((t) => t.id));

    const monthlyMap = new Map<string, { revenue: number; orders: number }>();
    const courseRevMap = new Map<string, number>();
    const tsRevMap = new Map<string, number>();

    let periodRevenue = 0;

    for (const order of raw.paidOrders) {
      let orderIncludedRevenue = 0;
      const monthKey = (order.paidAt ?? order.createdAt).toISOString().slice(0, 7);

      for (const item of order.items) {
        if (item.productType === 'COURSE') {
          if (scopedToInstructor && !ownedCourseIds.has(item.productId)) continue;
          const amt = Number(item.totalPrice);
          courseRevMap.set(item.productId, round2((courseRevMap.get(item.productId) ?? 0) + amt));
          orderIncludedRevenue += amt;
        } else if (item.productType === 'TEST_SERIES') {
          if (scopedToInstructor && !ownedTsIds.has(item.productId)) continue;
          const amt = Number(item.totalPrice);
          tsRevMap.set(item.productId, round2((tsRevMap.get(item.productId) ?? 0) + amt));
          orderIncludedRevenue += amt;
        }
      }

      if (orderIncludedRevenue > 0) {
        const effectiveRev = scopedToInstructor
          ? orderIncludedRevenue
          : Number(order.totalAmount);
        periodRevenue += effectiveRev;
        const bucket = monthlyMap.get(monthKey) ?? { revenue: 0, orders: 0 };
        bucket.revenue = round2(bucket.revenue + effectiveRev);
        bucket.orders += 1;
        monthlyMap.set(monthKey, bucket);
      }
    }

    const scopedRefunds = raw.refunds.filter((rf) => {
      if (!scopedToInstructor) return true;
      return rf.payment.order.items.some(
        (it) =>
          (it.productType === 'COURSE' && ownedCourseIds.has(it.productId)) ||
          (it.productType === 'TEST_SERIES' && ownedTsIds.has(it.productId)),
      );
    });

    const totalRefunds = round2(scopedRefunds.reduce((sum, r) => sum + Number(r.amount), 0));

    // Exam performance & subject-wise accuracy
    const examMap = new Map<
      string,
      { title: string; maxMarks: number; attempts: number; sumMarks: number; passCount: number }
    >();
    const subjectMap = new Map<string, { attempts: number; sumAccuracy: number }>();

    let sumPercentages = 0;
    let passedAttempts = 0;
    let evaluatedAttemptsCount = 0;

    for (const attempt of raw.examAttempts) {
      if (!attempt.result) continue;
      evaluatedAttemptsCount += 1;
      sumPercentages += Number(attempt.result.percentageScore);
      if (attempt.result.isPassed) passedAttempts += 1;

      const cur = examMap.get(attempt.testId) ?? {
        title: attempt.test.title,
        maxMarks: Number(attempt.test.maximumMarks),
        attempts: 0,
        sumMarks: 0,
        passCount: 0,
      };
      cur.attempts += 1;
      cur.sumMarks += Number(attempt.result.marksObtained);
      if (attempt.result.isPassed) cur.passCount += 1;
      examMap.set(attempt.testId, cur);

      if (Array.isArray(attempt.result.subjectBreakdown)) {
        for (const entry of attempt.result.subjectBreakdown as Array<Record<string, unknown>>) {
          const name = typeof entry.name === 'string' ? entry.name : 'General';
          const acc = typeof entry.accuracyPercent === 'number' ? entry.accuracyPercent : 0;
          const subCur = subjectMap.get(name) ?? { attempts: 0, sumAccuracy: 0 };
          subCur.attempts += 1;
          subCur.sumAccuracy += acc;
          subjectMap.set(name, subCur);
        }
      }
    }

    const recentPayments = raw.recentPayments
      .filter((p) => {
        if (!scopedToInstructor) return true;
        return p.order.items.some(
          (it) =>
            (it.productType === 'COURSE' && ownedCourseIds.has(it.productId)) ||
            (it.productType === 'TEST_SERIES' && ownedTsIds.has(it.productId)),
        );
      })
      .slice(0, 25)
      .map((p) => ({
        id: p.id,
        orderNumber: p.order.orderNumber,
        provider: p.provider,
        amount: Number(p.amount),
        currency: p.currency,
        status: p.status,
        createdAt: p.createdAt.toISOString(),
      }));

    return {
      scopedToInstructor,
      summary: {
        totalRevenue: scopedToInstructor ? round2(periodRevenue) : round2(raw.allTimeTotalRevenue),
        periodRevenue: round2(periodRevenue),
        totalRefunds,
        studentRegistrations: raw.studentRegistrations,
        activeStudents: raw.activeStudents,
        totalEnrollments: raw.totalEnrollments,
        examAttempts: raw.examAttempts.length,
        averageExamScorePercent:
          evaluatedAttemptsCount > 0 ? round2(sumPercentages / evaluatedAttemptsCount) : 0,
        passRatePercent:
          evaluatedAttemptsCount > 0
            ? round2((passedAttempts / evaluatedAttemptsCount) * 100)
            : 0,
      },
      monthlyRevenue: Array.from(monthlyMap.entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, val]) => ({ month, revenue: val.revenue, orders: val.orders })),
      courseRevenue: raw.allCourses
        .map((c) => ({
          courseId: c.id,
          title: c.title,
          enrollments: c._count.enrollments,
          revenue: courseRevMap.get(c.id) ?? 0,
        }))
        .sort((a, b) => b.revenue - a.revenue || b.enrollments - a.enrollments),
      testSeriesRevenue: raw.allTestSeries
        .map((ts) => ({
          testSeriesId: ts.id,
          title: ts.title,
          enrollments: ts._count.enrollments,
          revenue: tsRevMap.get(ts.id) ?? 0,
        }))
        .sort((a, b) => b.revenue - a.revenue || b.enrollments - a.enrollments),
      examPerformance: Array.from(examMap.entries()).map(([testId, stats]) => ({
        testId,
        title: stats.title,
        attempts: stats.attempts,
        averageMarks: round2(stats.sumMarks / stats.attempts),
        maximumMarks: stats.maxMarks,
        passRatePercent: round2((stats.passCount / stats.attempts) * 100),
      })),
      subjectPerformance: Array.from(subjectMap.entries()).map(([subjectName, stats]) => ({
        subjectName,
        attempts: stats.attempts,
        accuracyPercent: round2(stats.sumAccuracy / stats.attempts),
      })),
      popularCourses: [...raw.allCourses]
        .sort((a, b) => b._count.enrollments - a._count.enrollments)
        .slice(0, 10)
        .map((c) => ({
          id: c.id,
          title: c.title,
          enrollments: c._count.enrollments,
          pricingType: c.pricingType,
        })),
      popularTestSeries: [...raw.allTestSeries]
        .sort((a, b) => b._count.enrollments - a._count.enrollments)
        .slice(0, 10)
        .map((ts) => ({
          id: ts.id,
          title: ts.title,
          enrollments: ts._count.enrollments,
          pricingType: ts.pricingType,
        })),
      recentPayments,
      recentRefunds: scopedRefunds.slice(0, 25).map((r) => ({
        id: r.id,
        orderNumber: r.payment.order.orderNumber,
        amount: Number(r.amount),
        reason: r.reason,
        status: r.status,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  }

  private extractTable(
    report: AdminAnalyticsReport,
    type: ReportDatasetType,
  ): { title: string; columns: string[]; rows: Array<Array<string | number>> } {
    switch (type) {
      case 'revenue':
        return {
          title: 'Monthly Revenue Report',
          columns: ['Month', 'Paid Orders', 'Revenue'],
          rows: report.monthlyRevenue.map((m) => [m.month, m.orders, m.revenue.toFixed(2)]),
        };
      case 'courses':
      case 'enrollments':
        return {
          title: 'Course Enrollments & Revenue Report',
          columns: ['Course Title', 'Enrollments', 'Revenue'],
          rows: report.courseRevenue.map((c) => [c.title, c.enrollments, c.revenue.toFixed(2)]),
        };
      case 'test-series':
        return {
          title: 'Test Series Enrollments & Revenue Report',
          columns: ['Test Series', 'Enrollments', 'Revenue'],
          rows: report.testSeriesRevenue.map((t) => [
            t.title,
            t.enrollments,
            t.revenue.toFixed(2),
          ]),
        };
      case 'exams':
        return {
          title: 'Examination Performance Report',
          columns: ['Test Title', 'Attempts', 'Average Marks', 'Maximum Marks', 'Pass Rate (%)'],
          rows: report.examPerformance.map((e) => [
            e.title,
            e.attempts,
            e.averageMarks.toFixed(2),
            e.maximumMarks.toFixed(2),
            e.passRatePercent.toFixed(2),
          ]),
        };
      case 'payments':
        return {
          title: 'Payments Transaction Report',
          columns: ['Order #', 'Provider', 'Amount', 'Currency', 'Status', 'Date'],
          rows: report.recentPayments.map((p) => [
            p.orderNumber,
            p.provider,
            p.amount.toFixed(2),
            p.currency,
            p.status,
            p.createdAt.slice(0, 10),
          ]),
        };
      case 'refunds':
        return {
          title: 'Refunds Report',
          columns: ['Order #', 'Amount', 'Reason', 'Status', 'Date'],
          rows: report.recentRefunds.map((r) => [
            r.orderNumber,
            r.amount.toFixed(2),
            r.reason ?? '',
            r.status,
            r.createdAt.slice(0, 10),
          ]),
        };
    }
  }

  async exportReport(
    actorUser: AuthUser,
    query: {
      type: ReportDatasetType;
      format: ReportExportFormat;
      startDate?: string;
      endDate?: string;
    },
  ): Promise<{ buffer: Buffer; contentType: string; filename: string }> {
    const report = await this.getAnalyticsReport(actorUser, query);
    const table = this.extractTable(report, query.type);
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (query.format === 'csv') {
      const lines = [
        table.columns.map(csvEscape).join(','),
        ...table.rows.map((row) => row.map(csvEscape).join(',')),
      ];
      return {
        buffer: Buffer.from(lines.join('\r\n'), 'utf8'),
        contentType: 'text/csv; charset=utf-8',
        filename: `report-${query.type}-${dateStamp}.csv`,
      };
    }

    if (query.format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(query.type.toUpperCase());
      sheet.addRow(table.columns);
      sheet.getRow(1).font = { bold: true };
      for (const row of table.rows) {
        sheet.addRow(row);
      }
      sheet.columns.forEach((col) => {
        col.width = 22;
      });
      const arrayBuf = await workbook.xlsx.writeBuffer();
      return {
        buffer: Buffer.from(arrayBuf),
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        filename: `report-${query.type}-${dateStamp}.xlsx`,
      };
    }

    // PDF export via PDFKit
    const pdfBuffer = await new Promise<Buffer>((resolve, reject) => {
      const doc = new PDFDocument({ margin: 40, size: 'A4' });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      doc.fontSize(18).text(table.title);
      doc.moveDown(0.3);
      doc
        .fontSize(10)
        .fillColor('#555555')
        .text(
          `Generated: ${new Date().toISOString()} | Filter: ${query.startDate || 'All'} to ${
            query.endDate || 'Present'
          }`,
        );
      doc.moveDown(0.8);

      doc.fillColor('#111111').fontSize(10).text(table.columns.join('  |  '));
      doc.moveDown(0.3);
      doc
        .moveTo(40, doc.y)
        .lineTo(555, doc.y)
        .stroke();
      doc.moveDown(0.4);

      if (table.rows.length === 0) {
        doc.fontSize(10).fillColor('#666666').text('No matching records for this filter.');
      } else {
        for (const row of table.rows) {
          doc.fontSize(9).fillColor('#222222').text(row.map(String).join('  |  '));
          doc.moveDown(0.25);
        }
      }

      doc.end();
    });

    return {
      buffer: pdfBuffer,
      contentType: 'application/pdf',
      filename: `report-${query.type}-${dateStamp}.pdf`,
    };
  }
}

export const reportsService = new ReportsService();
