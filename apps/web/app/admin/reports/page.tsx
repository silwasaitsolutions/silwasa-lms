'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { ReportDatasetType, ReportExportFormat } from '@lms/shared';
import { BarChart3, Download, FileSpreadsheet, FileText } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AdminShell } from '@/components/layout/AdminShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { phase9Service } from '@/services/phase9.service';

export default function AdminReportsPage() {
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [exportDataset, setExportDataset] = useState<ReportDatasetType>('revenue');
  const [exporting, setExporting] = useState<ReportExportFormat | null>(null);
  const [exportErr, setExportErr] = useState<string | null>(null);

  const reportQuery = useQuery({
    queryKey: ['admin', 'reports', startDate, endDate],
    queryFn: () => phase9Service.getAnalyticsReport(startDate || undefined, endDate || undefined),
  });

  const handleExport = async (format: ReportExportFormat) => {
    setExporting(format);
    setExportErr(null);
    try {
      await phase9Service.downloadReportFile({
        type: exportDataset,
        format,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
    } catch (err) {
      setExportErr(err instanceof Error ? err.message : 'Export failed.');
    } finally {
      setExporting(null);
    }
  };

  const r = reportQuery.data;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Reports &amp; Analytics</h1>
            <p className="text-sm text-muted-foreground">
              Revenue, enrollments, examination pass rates, and downloadable CSV, Excel, &amp; PDF
              reports.
            </p>
          </div>
          {r?.scopedToInstructor ? (
            <Badge variant="warning">Instructor Scoped View (Assigned Content)</Badge>
          ) : null}
        </div>

        {exportErr ? <Alert variant="destructive">{exportErr}</Alert> : null}

        {/* Filters & Export Toolbar */}
        <Card>
          <CardContent className="flex flex-wrap items-end justify-between gap-4 pt-6">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Label htmlFor="rep-start">Start Date</Label>
                <Input
                  id="rep-start"
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="rep-end">End Date</Label>
                <Input
                  id="rep-end"
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                />
              </div>
              {startDate || endDate ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => {
                    setStartDate('');
                    setEndDate('');
                  }}
                >
                  Clear Dates
                </Button>
              ) : null}
            </div>

            <div className="flex flex-wrap items-end gap-2">
              <div className="space-y-1">
                <Label htmlFor="rep-dataset">Export Dataset</Label>
                <select
                  id="rep-dataset"
                  className="flex h-10 rounded-md border border-input bg-background px-3 text-sm"
                  value={exportDataset}
                  onChange={(e) => setExportDataset(e.target.value as ReportDatasetType)}
                >
                  <option value="revenue">Monthly Revenue</option>
                  <option value="courses">Course Revenue &amp; Enrollments</option>
                  <option value="test-series">Test Series Revenue</option>
                  <option value="exams">Examination Performance</option>
                  <option value="payments">Payments Ledger</option>
                  <option value="refunds">Refunds Ledger</option>
                </select>
              </div>
              <Button
                type="button"
                variant="outline"
                disabled={Boolean(exporting)}
                onClick={() => void handleExport('csv')}
              >
                <Download className="h-4 w-4" />
                {exporting === 'csv' ? 'Exporting...' : 'CSV'}
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={Boolean(exporting)}
                onClick={() => void handleExport('xlsx')}
              >
                <FileSpreadsheet className="h-4 w-4" />
                {exporting === 'xlsx' ? 'Exporting...' : 'Excel'}
              </Button>
              <Button
                type="button"
                disabled={Boolean(exporting)}
                onClick={() => void handleExport('pdf')}
              >
                <FileText className="h-4 w-4" />
                {exporting === 'pdf' ? 'Exporting...' : 'PDF'}
              </Button>
            </div>
          </CardContent>
        </Card>

        {reportQuery.isLoading ? (
          <Skeleton className="h-80 w-full" />
        ) : reportQuery.isError ? (
          <Alert variant="destructive">Failed to load analytics report.</Alert>
        ) : r ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Period Revenue</CardDescription>
                  <CardTitle className="text-2xl">INR {r.summary.periodRevenue.toFixed(2)}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  All-time: INR {r.summary.totalRevenue.toFixed(2)} | Refunds: INR{' '}
                  {r.summary.totalRefunds.toFixed(2)}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Enrollments</CardDescription>
                  <CardTitle className="text-2xl">{r.summary.totalEnrollments}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Students registered in period: {r.summary.studentRegistrations}
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Exam Attempts</CardDescription>
                  <CardTitle className="text-2xl">{r.summary.examAttempts}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Avg score: {r.summary.averageExamScorePercent}%
                </CardContent>
              </Card>
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Pass Rate</CardDescription>
                  <CardTitle className="text-2xl">{r.summary.passRatePercent}%</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Active students platform-wide: {r.summary.activeStudents}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <BarChart3 className="h-4 w-4 text-primary" />
                    Monthly Revenue Trend
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {r.monthlyRevenue.length === 0 ? (
                    <p className="py-12 text-center text-sm text-muted-foreground">
                      No paid orders in selected period.
                    </p>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={r.monthlyRevenue}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                          <YAxis tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Bar dataKey="revenue" name="Revenue" fill="#2563eb" radius={[4, 4, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Subject-Wise Examination Accuracy</CardTitle>
                </CardHeader>
                <CardContent>
                  {r.subjectPerformance.length === 0 ? (
                    <p className="py-12 text-center text-sm text-muted-foreground">
                      No subject exam telemetry recorded yet.
                    </p>
                  ) : (
                    <div className="divide-y rounded-md border text-sm">
                      {r.subjectPerformance.map((sub) => (
                        <div
                          key={sub.subjectName}
                          className="flex items-center justify-between p-3"
                        >
                          <span className="font-medium">{sub.subjectName}</span>
                          <span className="text-xs text-muted-foreground">
                            {sub.attempts} attempt(s) · <strong>{sub.accuracyPercent}%</strong>{' '}
                            accuracy
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Course Revenue &amp; Popularity</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="divide-y rounded-md border text-sm">
                    {r.courseRevenue.slice(0, 8).map((c) => (
                      <div key={c.courseId} className="flex items-center justify-between p-3">
                        <span className="font-medium">{c.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {c.enrollments} enrolled · INR {c.revenue.toFixed(2)}
                        </span>
                      </div>
                    ))}
                    {r.courseRevenue.length === 0 ? (
                      <p className="p-4 text-center text-muted-foreground">No courses found.</p>
                    ) : null}
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Test Series &amp; Exam Performance</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="divide-y rounded-md border text-sm">
                    {r.examPerformance.slice(0, 8).map((e) => (
                      <div key={e.testId} className="flex items-center justify-between p-3">
                        <span className="font-medium">{e.title}</span>
                        <span className="text-xs text-muted-foreground">
                          {e.attempts} attempts · Avg {e.averageMarks}/{e.maximumMarks} · Pass{' '}
                          {e.passRatePercent}%
                        </span>
                      </div>
                    ))}
                    {r.examPerformance.length === 0 ? (
                      <p className="p-4 text-center text-muted-foreground">
                        No examination attempts recorded in this window.
                      </p>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </AdminShell>
  );
}
