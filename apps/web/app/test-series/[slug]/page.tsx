'use client';

import { use, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Clock, Play } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import {
  enrollFreeTestSeries,
  fetchPublicTestSeriesBySlug,
  startTestAttempt,
} from '@/services/exams.service';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export default function PublicTestSeriesDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = use(params);
  const router = useRouter();
  const { data: user } = useAuth();
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const seriesQuery = useQuery({
    queryKey: ['public', 'test-series', slug],
    queryFn: () => fetchPublicTestSeriesBySlug(slug),
  });

  const enrollMutation = useMutation({
    mutationFn: (id: string) => enrollFreeTestSeries(id),
    onSuccess: () => {
      setErrMsg(null);
      setMsg('Enrolled in test series! You can now start any test below.');
    },
    onError: (err) => {
      setErrMsg(err instanceof Error ? err.message : 'Enrollment failed.');
    },
  });

  const startMutation = useMutation({
    mutationFn: (testId: string) => startTestAttempt(testId),
    onSuccess: (attempt) => {
      router.push(`/student/exams/${attempt.attemptId}`);
    },
    onError: (err) => {
      setErrMsg(err instanceof Error ? err.message : 'Unable to start test.');
    },
  });

  const ts = seriesQuery.data;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/test-series" className="font-semibold text-foreground">
            ← All Test Series
          </Link>
          <Button asChild size="sm" variant="outline">
            <Link href="/student/exams">My Exams</Link>
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        {seriesQuery.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : ts ? (
          <>
            {msg ? <Alert variant="success">{msg}</Alert> : null}
            {errMsg ? <Alert variant="destructive">{errMsg}</Alert> : null}

            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex gap-2">
                    <Badge variant={ts.pricingType === 'FREE' ? 'success' : 'outline'}>
                      {ts.pricingType === 'FREE'
                        ? 'FREE'
                        : `${ts.currency} ${(ts.salePrice ?? ts.regularPrice).toFixed(2)}`}
                    </Badge>
                    {ts.examType ? <Badge variant="secondary">{ts.examType}</Badge> : null}
                  </div>
                  {ts.pricingType === 'FREE' ? (
                    user ? (
                      <Button
                        size="sm"
                        onClick={() => enrollMutation.mutate(ts.id)}
                        disabled={enrollMutation.isPending}
                      >
                        Enroll Free
                      </Button>
                    ) : (
                      <Button asChild size="sm">
                        <Link href={`/login?redirect=${encodeURIComponent(`/test-series/${ts.slug}`)}`}>
                          Sign In to Enroll
                        </Link>
                      </Button>
                    )
                  ) : user ? (
                    <Button asChild size="sm">
                      <Link href={`/checkout?type=TEST_SERIES&id=${ts.id}`}>
                        Buy Now ({ts.currency} {(ts.salePrice ?? ts.regularPrice).toFixed(2)})
                      </Link>
                    </Button>
                  ) : (
                    <Button asChild size="sm">
                      <Link
                        href={`/login?redirect=${encodeURIComponent(
                          `/checkout?type=TEST_SERIES&id=${ts.id}`,
                        )}`}
                      >
                        Sign In to Buy
                      </Link>
                    </Button>
                  )}
                </div>
                <CardTitle className="pt-2 text-2xl">{ts.title}</CardTitle>
                {ts.description ? <CardDescription>{ts.description}</CardDescription> : null}
              </CardHeader>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Tests Included ({ts.tests.length})</CardTitle>
              </CardHeader>
              <CardContent className="divide-y">
                {ts.tests.length === 0 ? (
                  <p className="py-4 text-sm text-muted-foreground">No tests published yet.</p>
                ) : (
                  ts.tests.map((test) => (
                    <div
                      key={test.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium">{test.title}</p>
                        <p className="flex items-center gap-2 text-xs text-muted-foreground">
                          <span>{test.totalQuestions} Questions</span>
                          <span>·</span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            {test.durationMinutes} min
                          </span>
                          <span>·</span>
                          <span>{test.maximumMarks} Marks</span>
                        </p>
                      </div>
                      {user ? (
                        <Button
                          size="sm"
                          onClick={() => startMutation.mutate(test.id)}
                          disabled={startMutation.isPending}
                        >
                          <Play className="h-3.5 w-3.5" />
                          Start / Resume
                        </Button>
                      ) : (
                        <Button asChild size="sm" variant="outline">
                          <Link href={`/login?redirect=${encodeURIComponent(`/test-series/${ts.slug}`)}`}>
                            Sign In to Attempt
                          </Link>
                        </Button>
                      )}
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </>
        ) : (
          <Alert variant="destructive">Test series not found.</Alert>
        )}
      </main>
    </div>
  );
}
