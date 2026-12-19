'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, BookOpen } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchStudentCourses } from '@/services/courses.service';

export default function StudentCoursesPage() {
  const coursesQuery = useQuery({
    queryKey: ['student', 'courses'],
    queryFn: fetchStudentCourses,
  });

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">My Enrolled Courses</h1>
            <p className="text-sm text-muted-foreground">
              Continue learning and track lesson completion across your courses.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/courses">Browse Course Catalog</Link>
          </Button>
        </div>

        {coursesQuery.isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <Skeleton className="h-48 w-full" />
            <Skeleton className="h-48 w-full" />
          </div>
        ) : coursesQuery.data && coursesQuery.data.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2">
            {coursesQuery.data.map((enr) => (
              <Card key={enr.enrollmentId}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={enr.status === 'ACTIVE' ? 'success' : 'warning'}>
                      {enr.status}
                    </Badge>
                    <span className="text-xs font-medium text-primary">
                      {enr.progressPercent}% Complete
                    </span>
                  </div>
                  <CardTitle className="pt-1">{enr.course.title}</CardTitle>
                  <CardDescription>
                    {enr.course.moduleCount} modules · {enr.course.lessonCount} lessons
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-primary transition-all"
                      style={{ width: `${Math.min(100, enr.progressPercent)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>
                      {enr.expiresAt
                        ? `Expires: ${new Date(enr.expiresAt).toLocaleDateString()}`
                        : 'No expiry'}
                    </span>
                    {enr.status === 'ACTIVE' ? (
                      <Button asChild size="sm">
                        <Link href={`/student/courses/${enr.course.slug}`}>
                          Continue Learning
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <Card>
            <CardContent className="flex flex-col items-center gap-4 py-12 text-center">
              <BookOpen className="h-10 w-10 text-muted-foreground" />
              <div>
                <p className="font-medium">You have not enrolled in any courses yet.</p>
                <p className="text-sm text-muted-foreground">
                  Explore the course catalog to enroll in free courses.
                </p>
              </div>
              <Button asChild>
                <Link href="/courses">Explore Courses</Link>
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </StudentShell>
  );
}
