'use client';

import { use, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CourseLessonSummary } from '@lms/shared';
import { ArrowLeft, CheckCircle2, Circle, Download, Lock, PlayCircle } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  fetchStudentCoursePlayer,
  updateStudentLessonProgress,
} from '@/services/courses.service';

function toEmbedUrl(url: string, provider: string | null): string {
  if (provider === 'YOUTUBE') {
    const match = url.match(/(?:v=|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
    if (match?.[1]) return `https://www.youtube.com/embed/${match[1]}`;
  }
  if (provider === 'VIMEO') {
    const match = url.match(/vimeo\.com\/(\d+)/);
    if (match?.[1]) return `https://player.vimeo.com/video/${match[1]}`;
  }
  return url;
}

export default function StudentCoursePlayerPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const queryClient = useQueryClient();
  const [activeLessonId, setActiveLessonId] = useState<string | null>(null);

  const playerQuery = useQuery({
    queryKey: ['student', 'course-player', slug],
    queryFn: () => fetchStudentCoursePlayer(slug),
  });

  const flatLessons = useMemo(() => {
    const list: CourseLessonSummary[] = [];
    for (const mod of playerQuery.data?.course.modules ?? []) {
      for (const lesson of mod.lessons) {
        list.push(lesson);
      }
    }
    return list;
  }, [playerQuery.data]);

  useEffect(() => {
    if (!activeLessonId && flatLessons.length > 0) {
      setActiveLessonId(flatLessons[0]?.id ?? null);
    }
  }, [activeLessonId, flatLessons]);

  const activeLesson =
    flatLessons.find((l) => l.id === activeLessonId) ?? flatLessons[0] ?? null;

  const completedSet = new Set(playerQuery.data?.completedLessonIds ?? []);

  const progressMutation = useMutation({
    mutationFn: ({ lessonId, isCompleted }: { lessonId: string; isCompleted: boolean }) => {
      if (!playerQuery.data) throw new Error('Course not loaded');
      return updateStudentLessonProgress(playerQuery.data.course.id, lessonId, {
        isCompleted,
      });
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student', 'course-player', slug] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'courses'] });
    },
  });

  const activeIdx = activeLesson ? flatLessons.findIndex((l) => l.id === activeLesson.id) : -1;
  const nextLesson = activeIdx >= 0 ? flatLessons[activeIdx + 1] ?? null : null;

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Button asChild variant="outline" size="sm">
              <Link href="/student/courses">
                <ArrowLeft className="h-4 w-4" />
                My Courses
              </Link>
            </Button>
            <div>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                {playerQuery.data?.course.title ?? 'Course Player'}
              </h1>
              {playerQuery.data ? (
                <p className="text-xs text-muted-foreground">
                  Progress: {playerQuery.data.enrollment.progressPercent}% complete
                </p>
              ) : null}
            </div>
          </div>
          {playerQuery.data?.enrollment.completedAt ? (
            <Badge variant="success">Course Completed</Badge>
          ) : null}
        </div>

        {playerQuery.isLoading ? (
          <Skeleton className="h-96 w-full" />
        ) : playerQuery.isError ? (
          <Alert variant="destructive">
            {playerQuery.error instanceof Error
              ? playerQuery.error.message
              : 'Unable to load course player.'}
          </Alert>
        ) : playerQuery.data ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              {activeLesson ? (
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle>{activeLesson.title}</CardTitle>
                        <CardDescription>{activeLesson.lessonType}</CardDescription>
                      </div>
                      <Button
                        size="sm"
                        variant={completedSet.has(activeLesson.id) ? 'outline' : 'default'}
                        disabled={progressMutation.isPending}
                        onClick={() =>
                          progressMutation.mutate({
                            lessonId: activeLesson.id,
                            isCompleted: !completedSet.has(activeLesson.id),
                          })
                        }
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        {completedSet.has(activeLesson.id)
                          ? 'Completed (Undo)'
                          : 'Mark as Complete'}
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {activeLesson.availableFrom &&
                    new Date(activeLesson.availableFrom) > new Date() ? (
                      <Alert variant="warning">
                        <div className="flex items-center gap-2">
                          <Lock className="h-4 w-4" />
                          <span>
                            Scheduled to unlock on{' '}
                            {new Date(activeLesson.availableFrom).toLocaleString()}.
                          </span>
                        </div>
                      </Alert>
                    ) : (
                      <>
                        {activeLesson.lessonType === 'VIDEO' && activeLesson.videoReference ? (
                          activeLesson.videoProvider === 'SELF_HOSTED' ? (
                            <video
                              controls
                              src={activeLesson.videoReference}
                              className="aspect-video w-full rounded-lg bg-black"
                            />
                          ) : (
                            <div className="aspect-video overflow-hidden rounded-lg border bg-black">
                              <iframe
                                src={toEmbedUrl(
                                  activeLesson.videoReference,
                                  activeLesson.videoProvider,
                                )}
                                title={activeLesson.title}
                                className="h-full w-full"
                                allowFullScreen
                              />
                            </div>
                          )
                        ) : null}

                        {activeLesson.textContent ? (
                          <div
                            className="prose prose-slate max-w-none rounded-lg border bg-muted/20 p-4 text-sm"
                            dangerouslySetInnerHTML={{ __html: activeLesson.textContent }}
                          />
                        ) : null}

                        {activeLesson.resources.length > 0 ? (
                          <div className="space-y-2 border-t pt-4">
                            <p className="text-sm font-medium">Downloadable Materials</p>
                            <div className="flex flex-wrap gap-2">
                              {activeLesson.resources.map((res) => (
                                <Button key={res.id} asChild size="sm" variant="outline">
                                  <a href={res.fileUrl} target="_blank" rel="noreferrer">
                                    <Download className="h-3.5 w-3.5" />
                                    {res.title}
                                  </a>
                                </Button>
                              ))}
                            </div>
                          </div>
                        ) : null}
                      </>
                    )}

                    {nextLesson ? (
                      <div className="flex justify-end border-t pt-4">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setActiveLessonId(nextLesson.id)}
                        >
                          Next Lesson: {nextLesson.title} →
                        </Button>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              ) : (
                <Card>
                  <CardContent className="py-8 text-center text-sm text-muted-foreground">
                    No lessons have been published in this course yet.
                  </CardContent>
                </Card>
              )}
            </div>

            <Card className="lg:col-span-4">
              <CardHeader>
                <CardTitle className="text-base">Course Curriculum</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {playerQuery.data.course.modules.map((mod, mIdx) => (
                  <div key={mod.id} className="space-y-1.5">
                    <p className="text-xs font-semibold uppercase text-muted-foreground">
                      Module {mIdx + 1}: {mod.title}
                    </p>
                    <div className="space-y-1">
                      {mod.lessons.map((lesson) => {
                        const isDone = completedSet.has(lesson.id);
                        const isActive = activeLesson?.id === lesson.id;
                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            onClick={() => setActiveLessonId(lesson.id)}
                            className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left text-sm transition ${
                              isActive
                                ? 'bg-primary/10 font-medium text-primary'
                                : 'hover:bg-muted'
                            }`}
                          >
                            {isDone ? (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            ) : isActive ? (
                              <PlayCircle className="h-4 w-4 shrink-0 text-primary" />
                            ) : (
                              <Circle className="h-4 w-4 shrink-0 text-muted-foreground" />
                            )}
                            <span className="truncate">{lesson.title}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        ) : null}
      </div>
    </StudentShell>
  );
}
