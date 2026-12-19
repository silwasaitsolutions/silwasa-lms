'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CalendarClock,
  ClipboardCheck,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { StudentShell } from '@/components/layout/StudentShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import { studentPortalService } from '@/services/studentPortal.service';

export default function StudentDashboardPage() {
  const { data: user } = useAuth();
  const overviewQuery = useQuery({
    queryKey: ['student', 'overview'],
    queryFn: studentPortalService.getOverview,
  });

  const data = overviewQuery.data;

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">
              Welcome back, {user?.fullName ?? 'Student'}
            </h1>
            <p className="text-sm text-muted-foreground">
              {user?.studentProfile
                ? [
                    user.studentProfile.classGrade,
                    user.studentProfile.board,
                    user.studentProfile.academicSession,
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Your learning & exam performance overview.'
                : 'Your learning & exam performance overview.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">
              <UserCheck className="mr-1 h-3.5 w-3.5" />
              Verified Account
            </Badge>
            <Button asChild variant="outline" size="sm">
              <Link href="/student/profile">Edit Profile</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/courses">Explore Courses</Link>
            </Button>
          </div>
        </div>

        {overviewQuery.isLoading ? (
          <div className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
              <Skeleton className="h-28 w-full" />
            </div>
            <Skeleton className="h-72 w-full" />
          </div>
        ) : overviewQuery.isError ? (
          <Alert variant="destructive">Failed to load your dashboard metrics.</Alert>
        ) : data ? (
          <>
            {/* KPI Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardDescription>Enrolled Courses</CardDescription>
                    <BookOpen className="h-4 w-4 text-primary" />
                  </div>
                  <CardTitle className="text-3xl">{data.coursesSummary.totalEnrolled}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {data.coursesSummary.inProgress} in progress · {data.coursesSummary.completed}{' '}
                  completed
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardDescription>Test Series &amp; Exams</CardDescription>
                    <ClipboardCheck className="h-4 w-4 text-primary" />
                  </div>
                  <CardTitle className="text-3xl">{data.examsSummary.testsAttempted}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {data.examsSummary.enrolledTestSeries} enrolled test series
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardDescription>Avg / Best Score</CardDescription>
                    <TrendingUp className="h-4 w-4 text-primary" />
                  </div>
                  <CardTitle className="text-3xl">
                    {data.examsSummary.averageScorePercent}%
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Best: {data.examsSummary.bestScorePercent}% · Accuracy:{' '}
                  {data.examsSummary.overallAccuracyPercent}%
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardDescription>Certificates &amp; Orders</CardDescription>
                    <Award className="h-4 w-4 text-primary" />
                  </div>
                  <CardTitle className="text-3xl">{data.certificatesCount}</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {data.ordersCount} total order(s) ·{' '}
                  <Link href="/student/certificates" className="underline">
                    View Certificates
                  </Link>
                </CardContent>
              </Card>
            </div>

            {/* Score & Accuracy Chart + Course Progress */}
            <div className="grid gap-6 lg:grid-cols-5">
              <Card className="lg:col-span-3">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">Exam Performance Trend</CardTitle>
                      <CardDescription>
                        Percentage score &amp; accuracy across recent tests.
                      </CardDescription>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link href="/student/exams">All Exams</Link>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {data.examsSummary.scoreTrend.length === 0 ? (
                    <div className="flex h-60 flex-col items-center justify-center gap-2 text-center text-sm text-muted-foreground">
                      <p>No published examination attempts yet.</p>
                      <Button asChild size="sm" variant="outline">
                        <Link href="/student/exams">Take a Practice or Mock Test</Link>
                      </Button>
                    </div>
                  ) : (
                    <div className="h-64 w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={data.examsSummary.scoreTrend}>
                          <CartesianGrid strokeDasharray="3 3" />
                          <XAxis
                            dataKey="testTitle"
                            tick={{ fontSize: 11 }}
                            interval={0}
                            tickFormatter={(val: string) =>
                              val.length > 14 ? `${val.slice(0, 14)}...` : val
                            }
                          />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 11 }} />
                          <Tooltip />
                          <Area
                            type="monotone"
                            dataKey="percentageScore"
                            name="Score (%)"
                            stroke="#2563eb"
                            fill="#3b82f6"
                            fillOpacity={0.2}
                          />
                          <Area
                            type="monotone"
                            dataKey="accuracyPercent"
                            name="Accuracy (%)"
                            stroke="#10b981"
                            fill="#10b981"
                            fillOpacity={0.15}
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </CardContent>
              </Card>

              <Card className="lg:col-span-2">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-lg">Course Progress</CardTitle>
                      <CardDescription>Resume where you left off.</CardDescription>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link href="/student/courses">My Courses</Link>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {data.coursesSummary.items.length === 0 ? (
                    <div className="space-y-2 py-8 text-center text-sm text-muted-foreground">
                      <p>No active course enrollments yet.</p>
                      <Button asChild size="sm">
                        <Link href="/courses">Browse Courses</Link>
                      </Button>
                    </div>
                  ) : (
                    data.coursesSummary.items.map((course) => (
                      <div key={course.enrollmentId} className="space-y-1.5 rounded-md border p-3">
                        <div className="flex items-center justify-between gap-2 text-sm">
                          <Link
                            href={`/student/courses/${course.slug}`}
                            className="font-medium hover:underline"
                          >
                            {course.title}
                          </Link>
                          <span className="text-xs font-semibold">
                            {course.progressPercent.toFixed(0)}%
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className="h-full bg-primary transition-all"
                            style={{ width: `${Math.min(100, course.progressPercent)}%` }}
                          />
                        </div>
                        <p className="text-[11px] text-muted-foreground">
                          {course.completedLessons} / {course.totalLessons} lessons completed
                        </p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>

            {/* Upcoming Exams, Recent Results & Notifications */}
            <div className="grid gap-6 lg:grid-cols-3">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <CalendarClock className="h-4 w-4 text-primary" />
                    Upcoming &amp; Available Exams
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {data.upcomingExams.length === 0 ? (
                    <p className="text-muted-foreground">No pending exams available right now.</p>
                  ) : (
                    data.upcomingExams.map((exam) => (
                      <div key={exam.id} className="space-y-1 rounded-md border p-3">
                        <p className="font-medium">{exam.title}</p>
                        <p className="text-xs text-muted-foreground">
                          {exam.totalQuestions} Qs · {exam.durationMinutes} min · Attempts:{' '}
                          {exam.attemptsUsed}/{exam.attemptLimit}
                        </p>
                        <Button asChild size="sm" variant="outline" className="mt-1">
                          <Link href="/student/exams">
                            Open Exams <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </Button>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ClipboardCheck className="h-4 w-4 text-primary" />
                    Recent Examination Results
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {data.recentResults.length === 0 ? (
                    <p className="text-muted-foreground">Complete a test to view results here.</p>
                  ) : (
                    data.recentResults.map((res) => (
                      <div
                        key={res.attemptId}
                        className="flex items-center justify-between gap-2 rounded-md border p-3"
                      >
                        <div>
                          <Link
                            href={`/student/exams/results/${res.attemptId}`}
                            className="font-medium hover:underline"
                          >
                            {res.testTitle}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {res.marksObtained}/{res.totalMarks} marks · Accuracy{' '}
                            {res.accuracyPercent}%
                          </p>
                        </div>
                        <Badge variant={res.isPassed ? 'success' : 'warning'}>
                          {res.percentageScore}%
                        </Badge>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Bell className="h-4 w-4 text-primary" />
                      Recent Notifications
                    </CardTitle>
                    <Button asChild size="sm" variant="ghost">
                      <Link href="/student/notifications">View All</Link>
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 text-sm">
                  {data.recentNotifications.length === 0 ? (
                    <p className="text-muted-foreground">No recent alerts.</p>
                  ) : (
                    data.recentNotifications.map((notif) => (
                      <div key={notif.id} className="space-y-1 rounded-md border p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{notif.title}</span>
                          {!notif.isRead ? <Badge variant="success">New</Badge> : null}
                        </div>
                        <p className="text-xs text-muted-foreground">{notif.message}</p>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          </>
        ) : null}
      </div>
    </StudentShell>
  );
}
