'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BookOpen, ClipboardCheck, FileText, IndianRupee, Users } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { SystemHealthPanel } from '@/components/SystemHealthPanel';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchAdminDashboardOverview } from '@/services/cms.service';

export default function AdminDashboardPage() {
  const overviewQuery = useQuery({
    queryKey: ['admin', 'overview'],
    queryFn: fetchAdminDashboardOverview,
  });

  const data = overviewQuery.data;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Dashboard Overview</h1>
            <p className="text-sm text-muted-foreground">
              Real-time platform metrics, activity trends, and CMS shortcuts.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm">
              <Link href="/admin/pages">
                <FileText className="h-4 w-4" />
                Page Builder
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href="/admin/settings">Website &amp; SEO Settings</Link>
            </Button>
          </div>
        </div>

        {overviewQuery.isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
            <Skeleton className="h-28 w-full" />
          </div>
        ) : data ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardDescription>Students</CardDescription>
                    <Users className="h-4 w-4 text-primary" />
                  </div>
                  <CardTitle className="text-2xl">{data.metrics.totalStudents}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {data.metrics.activeStudents} active · {data.metrics.todayRegistrations} registered
                  today
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardDescription>Courses &amp; Test Series</CardDescription>
                    <BookOpen className="h-4 w-4 text-primary" />
                  </div>
                  <CardTitle className="text-2xl">
                    {data.metrics.totalCourses} / {data.metrics.totalTestSeries}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {data.metrics.publishedCourses} published courses
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardDescription>Examinations Attempted</CardDescription>
                    <ClipboardCheck className="h-4 w-4 text-primary" />
                  </div>
                  <CardTitle className="text-2xl">{data.metrics.totalExamAttempts}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Live test attempt records
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardDescription>Total Revenue</CardDescription>
                    <IndianRupee className="h-4 w-4 text-primary" />
                  </div>
                  <CardTitle className="text-2xl">
                    ₹{data.metrics.totalRevenue.toLocaleString('en-IN')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Monthly: ₹{data.metrics.monthlyRevenue.toLocaleString('en-IN')}
                </CardContent>
              </Card>
            </div>

            <Card>
              <CardHeader>
                <CardTitle>7-Day Platform Activity</CardTitle>
                <CardDescription>
                  Student registrations, enrollments, and exam attempts
                </CardDescription>
              </CardHeader>
              <CardContent className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.charts.dailyActivity}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="registrations"
                      name="Registrations"
                      stroke="#0f4c81"
                      fill="#0f4c81"
                      fillOpacity={0.2}
                    />
                    <Area
                      type="monotone"
                      dataKey="enrollments"
                      name="Enrollments"
                      stroke="#0ea5e9"
                      fill="#0ea5e9"
                      fillOpacity={0.2}
                    />
                    <Area
                      type="monotone"
                      dataKey="examAttempts"
                      name="Exam Attempts"
                      stroke="#10b981"
                      fill="#10b981"
                      fillOpacity={0.15}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>

            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardHeader>
                  <CardTitle>Recent Student Registrations</CardTitle>
                </CardHeader>
                <CardContent>
                  {data.recentStudents.length > 0 ? (
                    <div className="divide-y text-sm">
                      {data.recentStudents.map((student) => (
                        <div key={student.id} className="flex items-center justify-between py-2.5">
                          <div>
                            <p className="font-medium">{student.fullName}</p>
                            <p className="text-xs text-muted-foreground">{student.email}</p>
                          </div>
                          <Badge variant={student.status === 'ACTIVE' ? 'success' : 'warning'}>
                            {student.status}
                          </Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No student registrations yet.</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Recent Transactions</CardTitle>
                </CardHeader>
                <CardContent>
                  {data.recentTransactions.length > 0 ? (
                    <div className="divide-y text-sm">
                      {data.recentTransactions.map((tx) => (
                        <div key={tx.id} className="flex items-center justify-between py-2.5">
                          <div>
                            <p className="font-medium">{tx.orderNumber}</p>
                            <p className="text-xs text-muted-foreground">{tx.studentName}</p>
                          </div>
                          <div className="text-right">
                            <p className="font-medium">
                              {tx.currency} {tx.totalAmount.toFixed(2)}
                            </p>
                            <Badge variant="outline">{tx.status}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">No transactions recorded yet.</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        ) : null}

        <SystemHealthPanel />
      </div>
    </AdminShell>
  );
}
