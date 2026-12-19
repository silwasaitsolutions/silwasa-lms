'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation } from '@tanstack/react-query';
import type { CourseDetail, CourseLessonSummary } from '@lms/shared';
import { CheckCircle2, Lock, PlayCircle } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { enrollInFreeCourse } from '@/services/courses.service';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function CourseDetailClient({ course }: { course: CourseDetail }) {
  const router = useRouter();
  const { data: user } = useAuth();
  const [previewLesson, setPreviewLesson] = useState<CourseLessonSummary | null>(null);
  const [enrollMessage, setEnrollMessage] = useState<string | null>(null);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  const enrollMutation = useMutation({
    mutationFn: () => enrollInFreeCourse(course.id),
    onSuccess: () => {
      setEnrollError(null);
      setEnrollMessage('Enrolled successfully! Opening course player...');
      router.push(`/student/courses/${course.slug}`);
    },
    onError: (err) => {
      setEnrollError(err instanceof Error ? err.message : 'Unable to enroll.');
    },
  });

  const effectivePrice = course.salePrice ?? course.regularPrice;

  return (
    <div className="space-y-8">
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="flex flex-wrap gap-2">
            {course.category ? <Badge variant="secondary">{course.category.name}</Badge> : null}
            <Badge variant="outline">{course.difficulty}</Badge>
            <Badge variant="outline">{course.language}</Badge>
          </div>
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{course.title}</h1>
          {course.shortDescription ? (
            <p className="text-base text-muted-foreground">{course.shortDescription}</p>
          ) : null}
          {course.instructor ? (
            <p className="text-sm text-muted-foreground">
              Instructor: <strong className="text-foreground">{course.instructor.fullName}</strong>
              {course.instructor.headline ? ` — ${course.instructor.headline}` : ''}
            </p>
          ) : null}

          {course.learningOutcomes.length > 0 ? (
            <Card>
              <CardHeader>
                <CardTitle>What You Will Learn</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-2 sm:grid-cols-2">
                {course.learningOutcomes.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-sm">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                    <span>{item}</span>
                  </div>
                ))}
              </CardContent>
            </Card>
          ) : null}

          {course.fullDescription ? (
            <Card>
              <CardHeader>
                <CardTitle>Course Overview</CardTitle>
              </CardHeader>
              <CardContent>
                <div
                  className="prose prose-slate max-w-none text-sm"
                  dangerouslySetInnerHTML={{ __html: course.fullDescription }}
                />
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Course Curriculum</CardTitle>
              <CardDescription>
                {course.moduleCount} module(s) · {course.lessonCount} lesson(s)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {course.modules.map((mod, idx) => (
                <div key={mod.id} className="rounded-lg border">
                  <div className="border-b bg-muted/40 px-4 py-2.5 font-medium">
                    Module {idx + 1}: {mod.title}
                  </div>
                  <div className="divide-y">
                    {mod.lessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm"
                      >
                        <div className="flex items-center gap-2">
                          {lesson.isFreePreview ? (
                            <PlayCircle className="h-4 w-4 text-primary" />
                          ) : (
                            <Lock className="h-4 w-4 text-muted-foreground" />
                          )}
                          <span>{lesson.title}</span>
                          <Badge variant="outline">{lesson.lessonType}</Badge>
                        </div>
                        {lesson.isFreePreview ? (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => setPreviewLesson(lesson)}
                          >
                            Preview
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          {previewLesson ? (
            <Card className="border-primary">
              <CardHeader className="flex flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base">Free Preview: {previewLesson.title}</CardTitle>
                <Button size="sm" variant="ghost" onClick={() => setPreviewLesson(null)}>
                  Close
                </Button>
              </CardHeader>
              <CardContent>
                {previewLesson.videoReference ? (
                  <p className="text-sm">
                    Preview Video:{' '}
                    <a
                      href={previewLesson.videoReference}
                      target="_blank"
                      rel="noreferrer"
                      className="text-primary underline"
                    >
                      {previewLesson.videoReference}
                    </a>
                  </p>
                ) : previewLesson.textContent ? (
                  <div
                    className="prose prose-sm max-w-none"
                    dangerouslySetInnerHTML={{ __html: previewLesson.textContent }}
                  />
                ) : (
                  <p className="text-sm text-muted-foreground">Preview content available.</p>
                )}
              </CardContent>
            </Card>
          ) : null}
        </div>

        <div className="lg:col-span-4">
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>
                {course.pricingType === 'FREE' ? (
                  <span className="text-emerald-700">Free Course</span>
                ) : (
                  <span>
                    {course.currency} {effectivePrice.toFixed(2)}
                  </span>
                )}
              </CardTitle>
              <CardDescription>
                {course.validityDays
                  ? `${course.validityDays} days access after enrollment`
                  : 'Full course access'}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {enrollMessage ? <Alert variant="success">{enrollMessage}</Alert> : null}
              {enrollError ? <Alert variant="destructive">{enrollError}</Alert> : null}

              {course.pricingType === 'FREE' ? (
                user ? (
                  <Button
                    className="w-full"
                    size="lg"
                    onClick={() => enrollMutation.mutate()}
                    disabled={enrollMutation.isPending}
                  >
                    {enrollMutation.isPending ? 'Enrolling...' : 'Enroll Free & Start Learning'}
                  </Button>
                ) : (
                  <Button asChild className="w-full" size="lg">
                    <Link href={`/login?redirect=${encodeURIComponent(`/courses/${course.slug}`)}`}>
                      Sign In to Enroll Free
                    </Link>
                  </Button>
                )
              ) : user ? (
                <Button asChild className="w-full" size="lg">
                  <Link href={`/checkout?type=COURSE&id=${course.id}`}>
                    Enroll &amp; Pay ({course.currency}{' '}
                    {(course.salePrice ?? course.regularPrice).toFixed(2)})
                  </Link>
                </Button>
              ) : (
                <Button asChild className="w-full" size="lg">
                  <Link
                    href={`/login?redirect=${encodeURIComponent(
                      `/checkout?type=COURSE&id=${course.id}`,
                    )}`}
                  >
                    Sign In to Buy Course
                  </Link>
                </Button>
              )}

              <ul className="space-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                <li>Modules: {course.moduleCount}</li>
                <li>Lessons: {course.lessonCount}</li>
                <li>Enrolled Students: {course.enrollmentCount}</li>
                {course.certificateEnabled ? <li>Includes Completion Certificate</li> : null}
              </ul>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
