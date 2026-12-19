'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS, type PublishStatusType } from '@lms/shared';
import { ArrowLeft, Plus, Save, Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { MathText } from '@/components/exams/MathText';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  assignTestQuestions,
  createTestSection,
  fetchAdminQuestions,
  fetchAdminTestById,
  removeTestQuestion,
  updateAdminTest,
} from '@/services/exams.service';

export default function AdminTestEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const testQuery = useQuery({
    queryKey: ['admin', 'test', id],
    queryFn: () => fetchAdminTestById(id),
  });

  const bankQuery = useQuery({
    queryKey: ['admin', 'questions', 'assigner'],
    queryFn: () => fetchAdminQuestions({ page: 1, limit: 50 }),
  });

  const [title, setTitle] = useState('');
  const [status, setStatus] = useState<PublishStatusType>('DRAFT');
  const [durationMinutes, setDurationMinutes] = useState('30');
  const [maximumMarks, setMaximumMarks] = useState('100');
  const [passingMarks, setPassingMarks] = useState('40');
  const [attemptLimit, setAttemptLimit] = useState('1');
  const [shuffleQuestions, setShuffleQuestions] = useState(false);
  const [shuffleOptions, setShuffleOptions] = useState(false);
  const [immediateResult, setImmediateResult] = useState(true);
  const [allowAnswerChange, setAllowAnswerChange] = useState(true);
  const [allowMarkForReview, setAllowMarkForReview] = useState(true);
  const [isFree, setIsFree] = useState(true);
  const [instructions, setInstructions] = useState('');
  const [sectionTitle, setSectionTitle] = useState('');
  const [selectedSectionId, setSelectedSectionId] = useState('');

  useEffect(() => {
    const t = testQuery.data;
    if (!t) return;
    setTitle(t.title);
    setStatus(t.status);
    setDurationMinutes(String(t.durationMinutes));
    setMaximumMarks(String(t.maximumMarks));
    setPassingMarks(String(t.passingMarks));
    setAttemptLimit(String(t.attemptLimit));
    setShuffleQuestions(t.shuffleQuestions);
    setShuffleOptions(t.shuffleOptions);
    setImmediateResult(t.immediateResult);
    setAllowAnswerChange(t.allowAnswerChange);
    setAllowMarkForReview(t.allowMarkForReview);
    setIsFree(t.isFree);
    setInstructions(t.instructions ?? '');
  }, [testQuery.data]);

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'test', id] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'tests'] });
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      updateAdminTest(id, {
        title,
        status,
        durationMinutes: Number(durationMinutes),
        maximumMarks: Number(maximumMarks),
        passingMarks: Number(passingMarks),
        attemptLimit: Number(attemptLimit),
        shuffleQuestions,
        shuffleOptions,
        immediateResult,
        allowAnswerChange,
        allowMarkForReview,
        isFree,
        instructions: instructions || null,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Test configuration saved.' });
      invalidate();
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save test.',
      });
    },
  });

  const sectionMutation = useMutation({
    mutationFn: () => createTestSection(id, { title: sectionTitle }),
    onSuccess: () => {
      setSectionTitle('');
      invalidate();
    },
  });

  const assignMutation = useMutation({
    mutationFn: (questionId: string) =>
      assignTestQuestions(id, [{ questionId, sectionId: selectedSectionId || null }]),
    onSuccess: invalidate,
  });

  const removeMutation = useMutation({
    mutationFn: (questionId: string) => removeTestQuestion(id, questionId),
    onSuccess: invalidate,
  });

  const assignedIds = new Set(testQuery.data?.testQuestions.map((tq) => tq.questionId) ?? []);

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.EXAMS_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/tests">
                  <ArrowLeft className="h-4 w-4" />
                  All Tests
                </Link>
              </Button>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                Configure Test: {title || 'Loading...'}
              </h1>
            </div>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              <Save className="h-4 w-4" />
              Save Configuration
            </Button>
          </div>

          {feedback ? (
            <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
              {feedback.text}
            </Alert>
          ) : null}

          {testQuery.isLoading ? (
            <Skeleton className="h-64 w-full" />
          ) : testQuery.data ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Exam Rules &amp; Timing</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label>Title</Label>
                      <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label>Status</Label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value as PublishStatusType)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="DRAFT">DRAFT</option>
                        <option value="PUBLISHED">PUBLISHED</option>
                        <option value="ARCHIVED">ARCHIVED</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Duration (Minutes)</Label>
                      <Input
                        type="number"
                        min="1"
                        value={durationMinutes}
                        onChange={(e) => setDurationMinutes(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Maximum Marks</Label>
                      <Input
                        type="number"
                        value={maximumMarks}
                        onChange={(e) => setMaximumMarks(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Passing Marks</Label>
                      <Input
                        type="number"
                        value={passingMarks}
                        onChange={(e) => setPassingMarks(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Attempt Limit (0 = Unlimited)</Label>
                      <Input
                        type="number"
                        min="0"
                        value={attemptLimit}
                        onChange={(e) => setAttemptLimit(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6 text-sm">
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isFree}
                        onChange={(e) => setIsFree(e.target.checked)}
                      />
                      <span>Free Test</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={shuffleQuestions}
                        onChange={(e) => setShuffleQuestions(e.target.checked)}
                      />
                      <span>Shuffle Questions</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={shuffleOptions}
                        onChange={(e) => setShuffleOptions(e.target.checked)}
                      />
                      <span>Shuffle Options</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={immediateResult}
                        onChange={(e) => setImmediateResult(e.target.checked)}
                      />
                      <span>Immediate Result Publication</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={allowAnswerChange}
                        onChange={(e) => setAllowAnswerChange(e.target.checked)}
                      />
                      <span>Allow Changing Answers</span>
                    </label>
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={allowMarkForReview}
                        onChange={(e) => setAllowMarkForReview(e.target.checked)}
                      />
                      <span>Allow Mark for Review</span>
                    </label>
                  </div>

                  <div className="space-y-1">
                    <Label>Instructions</Label>
                    <textarea
                      rows={2}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      className="w-full rounded-md border border-input bg-background p-2.5 text-sm"
                    />
                  </div>
                </CardContent>
              </Card>

              <div className="grid gap-6 lg:grid-cols-2">
                <Card>
                  <CardHeader>
                    <CardTitle>
                      Assigned Questions ({testQuery.data.testQuestions.length})
                    </CardTitle>
                    <CardDescription>
                      Sections:{' '}
                      {testQuery.data.sections.map((s) => s.title).join(', ') || 'Single section'}
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        sectionMutation.mutate();
                      }}
                      className="flex gap-2"
                    >
                      <Input
                        placeholder="Add section (e.g. Physics)"
                        value={sectionTitle}
                        onChange={(e) => setSectionTitle(e.target.value)}
                        required
                      />
                      <Button type="submit" size="sm" variant="outline">
                        Add Section
                      </Button>
                    </form>

                    {testQuery.data.testQuestions.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        No questions assigned yet. Pick from the Question Bank on the right.
                      </p>
                    ) : (
                      <div className="divide-y rounded-lg border">
                        {testQuery.data.testQuestions.map((tq, idx) => (
                          <div
                            key={tq.id}
                            className="flex items-start justify-between gap-3 p-3 text-sm"
                          >
                            <div>
                              <span className="font-medium">
                                {idx + 1}. <MathText text={tq.question.questionText} />
                              </span>
                              <div className="mt-1 flex gap-1.5">
                                <Badge variant="outline">{tq.question.questionType}</Badge>
                                <span className="text-xs text-muted-foreground">
                                  +{tq.marksOverride ?? tq.question.marks} / -
                                  {tq.negOverride ?? tq.question.negativeMarks}
                                </span>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-destructive"
                              onClick={() => removeMutation.mutate(tq.questionId)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Assign from Question Bank</CardTitle>
                    {testQuery.data.sections.length > 0 ? (
                      <select
                        value={selectedSectionId}
                        onChange={(e) => setSelectedSectionId(e.target.value)}
                        className="mt-2 flex h-9 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="">Default Section</option>
                        {testQuery.data.sections.map((s) => (
                          <option key={s.id} value={s.id}>
                            Section: {s.title}
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </CardHeader>
                  <CardContent className="max-h-[500px] space-y-2 overflow-y-auto">
                    {bankQuery.data?.questions.map((q) => {
                      const already = assignedIds.has(q.id);
                      return (
                        <div
                          key={q.id}
                          className="flex items-center justify-between gap-2 rounded-lg border p-2.5 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium">
                              <MathText text={q.questionText} />
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {q.questionType} · {q.difficulty}
                            </p>
                          </div>
                          <Button
                            size="sm"
                            variant={already ? 'secondary' : 'outline'}
                            disabled={already || assignMutation.isPending}
                            onClick={() => assignMutation.mutate(q.id)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {already ? 'Added' : 'Add'}
                          </Button>
                        </div>
                      );
                    })}
                  </CardContent>
                </Card>
              </div>
            </>
          ) : null}
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
