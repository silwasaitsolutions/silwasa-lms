'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Award, Clock, Play, Trophy } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import {
  fetchPublicLeaderboard,
  fetchPublicPracticeTests,
  fetchStudentAttemptHistory,
  fetchStudentTestSeries,
  startTestAttempt,
} from '@/services/exams.service';

export default function StudentExamsHubPage() {
  const router = useRouter();
  const [tab, setTab] = useState<'tests' | 'history' | 'leaderboard'>('tests');
  const [lbPeriod, setLbPeriod] = useState<'all' | 'weekly' | 'monthly'>('all');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const seriesQuery = useQuery({
    queryKey: ['student', 'test-series'],
    queryFn: fetchStudentTestSeries,
  });
  const practiceQuery = useQuery({
    queryKey: ['public', 'practice-tests'],
    queryFn: fetchPublicPracticeTests,
  });
  const historyQuery = useQuery({
    queryKey: ['student', 'attempt-history'],
    queryFn: fetchStudentAttemptHistory,
  });
  const leaderboardQuery = useQuery({
    queryKey: ['public', 'leaderboard', lbPeriod],
    queryFn: () => fetchPublicLeaderboard({ period: lbPeriod }),
  });

  const startMutation = useMutation({
    mutationFn: startTestAttempt,
    onSuccess: (state) => {
      router.push(`/student/exams/${state.attemptId}`);
    },
    onError: (err) => {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to start examination.');
    },
  });

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">Examinations &amp; Test Series</h1>
            <p className="text-sm text-muted-foreground">
              Launch mock tests, resume active attempts, review results, and inspect leaderboards.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/test-series">Browse All Test Series</Link>
          </Button>
        </div>

        {errorMsg ? <Alert variant="destructive">{errorMsg}</Alert> : null}

        <div className="flex flex-wrap gap-2 border-b pb-3">
          <Button
            size="sm"
            variant={tab === 'tests' ? 'default' : 'outline'}
            onClick={() => setTab('tests')}
          >
            Available Tests &amp; Series
          </Button>
          <Button
            size="sm"
            variant={tab === 'history' ? 'default' : 'outline'}
            onClick={() => setTab('history')}
          >
            Attempt History &amp; Results ({historyQuery.data?.length ?? 0})
          </Button>
          <Button
            size="sm"
            variant={tab === 'leaderboard' ? 'default' : 'outline'}
            onClick={() => setTab('leaderboard')}
          >
            <Trophy className="h-4 w-4" />
            Leaderboards
          </Button>
        </div>

        {tab === 'tests' ? (
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Enrolled Test Series</CardTitle>
                <CardDescription>Your active test series subscriptions</CardDescription>
              </CardHeader>
              <CardContent>
                {seriesQuery.isLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : seriesQuery.data && seriesQuery.data.length > 0 ? (
                  <div className="grid gap-4 md:grid-cols-2">
                    {seriesQuery.data.map((enr) => (
                      <div
                        key={enr.enrollmentId}
                        className="flex items-center justify-between rounded-lg border p-4"
                      >
                        <div>
                          <p className="font-medium">{enr.testSeries.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {enr.testSeries.totalTests} Tests · {enr.status}
                          </p>
                        </div>
                        <Button asChild size="sm">
                          <Link href={`/test-series/${enr.testSeries.slug}`}>Open Series</Link>
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No test series enrollments yet.{' '}
                    <Link href="/test-series" className="text-primary underline">
                      Explore free test series
                    </Link>
                    .
                  </p>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Free Mock &amp; Practice Tests</CardTitle>
                <CardDescription>Start an examination immediately</CardDescription>
              </CardHeader>
              <CardContent>
                {practiceQuery.isLoading ? (
                  <Skeleton className="h-32 w-full" />
                ) : practiceQuery.data && practiceQuery.data.tests.length > 0 ? (
                  <div className="divide-y">
                    {practiceQuery.data.tests.map((test) => (
                      <div
                        key={test.id}
                        className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div>
                          <p className="font-medium">{test.title}</p>
                          <p className="flex items-center gap-2 text-xs text-muted-foreground">
                            <Badge variant="outline">{test.testType}</Badge>
                            <span>{test.totalQuestions} Questions</span>
                            <span className="inline-flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {test.durationMinutes} min
                            </span>
                            <span>{test.maximumMarks} Marks</span>
                          </p>
                        </div>
                        <Button
                          size="sm"
                          onClick={() => startMutation.mutate(test.id)}
                          disabled={startMutation.isPending}
                        >
                          <Play className="h-3.5 w-3.5" />
                          Start Test
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No free practice tests published yet.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        ) : null}

        {tab === 'history' ? (
          <Card>
            <CardHeader>
              <CardTitle>Examination History</CardTitle>
            </CardHeader>
            <CardContent>
              {historyQuery.isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : historyQuery.data && historyQuery.data.length > 0 ? (
                <div className="divide-y text-sm">
                  {historyQuery.data.map((item) => (
                    <div
                      key={item.attemptId}
                      className="flex flex-wrap items-center justify-between gap-3 py-3"
                    >
                      <div>
                        <p className="font-medium">
                          {item.testTitle} (Attempt #{item.attemptNumber})
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Started {new Date(item.startedAt).toLocaleString()} · Status: {item.status}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        {item.marksObtained !== null ? (
                          <div className="text-right">
                            <p className="font-semibold">
                              {item.marksObtained} / {item.totalMarks} ({item.percentageScore}%)
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Rank: {item.rank ?? '—'} ·{' '}
                              {item.isPassed ? 'Passed' : 'Not Passed'}
                            </p>
                          </div>
                        ) : null}
                        {item.status === 'IN_PROGRESS' ? (
                          <Button asChild size="sm">
                            <Link href={`/student/exams/${item.attemptId}`}>Resume Exam</Link>
                          </Button>
                        ) : (
                          <Button asChild size="sm" variant="outline">
                            <Link href={`/student/exams/results/${item.attemptId}`}>
                              View Analysis
                            </Link>
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No examination attempts yet.</p>
              )}
            </CardContent>
          </Card>
        ) : null}

        {tab === 'leaderboard' ? (
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-primary" />
                  Performance Leaderboard
                </CardTitle>
                <CardDescription>
                  Ranked by highest score, tie-broken by fastest completion time.
                </CardDescription>
              </div>
              <select
                value={lbPeriod}
                onChange={(e) => setLbPeriod(e.target.value as 'all' | 'weekly' | 'monthly')}
                className="flex h-9 rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="all">All Time</option>
                <option value="weekly">This Week</option>
                <option value="monthly">This Month</option>
              </select>
            </CardHeader>
            <CardContent>
              {leaderboardQuery.isLoading ? (
                <Skeleton className="h-40 w-full" />
              ) : leaderboardQuery.data && leaderboardQuery.data.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b text-xs uppercase text-muted-foreground">
                      <tr>
                        <th className="py-2 pr-4">Rank</th>
                        <th className="py-2 pr-4">Student</th>
                        <th className="py-2 pr-4">Test</th>
                        <th className="py-2 pr-4">Score</th>
                        <th className="py-2 pr-4">Accuracy</th>
                        <th className="py-2">Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {leaderboardQuery.data.map((row) => (
                        <tr key={`${row.rank}-${row.displayName}-${row.timeTakenSeconds}`}>
                          <td className="py-2.5 pr-4 font-bold text-primary">#{row.rank}</td>
                          <td className="py-2.5 pr-4 font-medium">{row.displayName}</td>
                          <td className="py-2.5 pr-4 text-muted-foreground">{row.testTitle}</td>
                          <td className="py-2.5 pr-4">
                            {row.marksObtained} / {row.totalMarks} ({row.percentageScore}%)
                          </td>
                          <td className="py-2.5 pr-4">{row.accuracyPercent}%</td>
                          <td className="py-2.5">{Math.round(row.timeTakenSeconds / 60)}m</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No leaderboard entries yet.</p>
              )}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </StudentShell>
  );
}
