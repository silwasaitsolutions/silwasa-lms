'use client';

import { use } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowLeft, CheckCircle2, Printer, XCircle } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { MathText } from '@/components/exams/MathText';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchAttemptResult } from '@/services/exams.service';

export default function ExamResultDetailPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = use(params);

  const resultQuery = useQuery({
    queryKey: ['student', 'exam-result', attemptId],
    queryFn: () => fetchAttemptResult(attemptId),
  });

  const data = resultQuery.data;

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <Button asChild variant="outline" size="sm">
            <Link href="/student/exams">
              <ArrowLeft className="h-4 w-4" />
              Back to Exams
            </Link>
          </Button>
          {data?.resultPublished ? (
            <Button size="sm" variant="outline" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Download / Print Result PDF
            </Button>
          ) : null}
        </div>

        {resultQuery.isLoading ? (
          <Skeleton className="h-72 w-full" />
        ) : resultQuery.isError ? (
          <Alert variant="destructive">
            {resultQuery.error instanceof Error
              ? resultQuery.error.message
              : 'Unable to load result.'}
          </Alert>
        ) : data && !data.resultPublished ? (
          <Card>
            <CardHeader>
              <CardTitle>{data.testTitle} — Submitted</CardTitle>
              <CardDescription>Status: {data.status}</CardDescription>
            </CardHeader>
            <CardContent>
              <Alert variant="warning">
                Your responses have been recorded. Results and answer explanations will be published
                {data.resultPublishAt
                  ? ` on ${new Date(data.resultPublishAt).toLocaleString()}.`
                  : ' by the administrator.'}
              </Alert>
            </CardContent>
          </Card>
        ) : data && data.result ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h1 className="text-2xl font-bold tracking-tight">{data.testTitle} — Analysis</h1>
                <p className="text-sm text-muted-foreground">
                  Submitted {data.submittedAt ? new Date(data.submittedAt).toLocaleString() : ''}
                </p>
              </div>
              <Badge variant={data.result.isPassed ? 'success' : 'warning'}>
                {data.result.isPassed ? 'PASSED' : 'NEEDS IMPROVEMENT'}
              </Badge>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Marks Obtained</CardDescription>
                  <CardTitle className="text-2xl">
                    {data.result.marksObtained} / {data.result.totalMarks}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Score: {data.result.percentageScore}%
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Accuracy</CardDescription>
                  <CardTitle className="text-2xl">{data.result.accuracyPercent}%</CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  {data.result.correctCount} correct · {data.result.incorrectCount} incorrect ·{' '}
                  {data.result.unattemptedCount} skipped
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Rank</CardDescription>
                  <CardTitle className="text-2xl">
                    {data.result.rank ? `#${data.result.rank}` : '—'}
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Among submitted attempts
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Time Taken</CardDescription>
                  <CardTitle className="text-2xl">
                    {Math.floor(data.result.timeTakenSeconds / 60)}m{' '}
                    {data.result.timeTakenSeconds % 60}s
                  </CardTitle>
                </CardHeader>
                <CardContent className="text-xs text-muted-foreground">
                  Total Questions: {data.result.totalQuestions}
                </CardContent>
              </Card>
            </div>

            {data.result.subjectBreakdown.length > 0 ? (
              <Card>
                <CardHeader>
                  <CardTitle>Subject-Wise Performance</CardTitle>
                </CardHeader>
                <CardContent className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.result.subjectBreakdown}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="marksObtained" name="Marks Obtained" fill="#0f4c81" />
                      <Bar dataKey="totalMarks" name="Max Marks" fill="#cbd5e1" />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
            ) : null}

            <Card>
              <CardHeader>
                <CardTitle>Question-by-Question Review</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                {data.questionReviews.map((qr, idx) => (
                  <div key={qr.questionId} className="space-y-2 rounded-lg border p-4 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 font-medium">
                        {qr.isCorrect === true ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                        ) : qr.isCorrect === false ? (
                          <XCircle className="h-4 w-4 text-destructive" />
                        ) : null}
                        <span>Question {idx + 1}</span>
                      </div>
                      <Badge variant="outline">
                        Marks: {qr.marksAwarded} · Time: {qr.timeSpentSeconds}s
                      </Badge>
                    </div>
                    <p className="font-medium">
                      <MathText text={qr.questionText} />
                    </p>
                    <div className="grid gap-2 text-xs sm:grid-cols-2">
                      <div className="rounded bg-muted/40 p-2">
                        <span className="font-semibold">Your Answer: </span>
                        <code>{JSON.stringify(qr.selectedAnswer ?? 'Unattempted')}</code>
                      </div>
                      <div className="rounded bg-emerald-50 p-2 text-emerald-900">
                        <span className="font-semibold">Correct Answer: </span>
                        <code>{JSON.stringify(qr.correctAnswer)}</code>
                      </div>
                    </div>
                    {qr.explanation ? (
                      <p className="rounded border-l-2 border-primary pl-3 text-xs text-muted-foreground">
                        <strong>Explanation: </strong>
                        <MathText text={qr.explanation} />
                      </p>
                    ) : null}
                  </div>
                ))}
              </CardContent>
            </Card>
          </>
        ) : null}
      </div>
    </StudentShell>
  );
}
