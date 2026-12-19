'use client';

import { use, useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Clock, Flag, Send } from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { MathText } from '@/components/exams/MathText';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import {
  fetchAttemptState,
  saveAttemptAnswer,
  submitAttempt,
} from '@/services/exams.service';

function formatCountdown(seconds: number): string {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return [hrs, mins, secs].map((n) => String(n).padStart(2, '0')).join(':');
}

function hasAnswerValue(val: unknown): boolean {
  if (val === null || val === undefined) return false;
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    if ('key' in obj) return Boolean(obj.key);
    if ('keys' in obj) return Array.isArray(obj.keys) && obj.keys.length > 0;
    if ('value' in obj) return obj.value !== '' && obj.value !== null && obj.value !== undefined;
    if ('text' in obj) return typeof obj.text === 'string' && obj.text.trim().length > 0;
    if ('pairs' in obj) return Array.isArray(obj.pairs) && obj.pairs.length > 0;
  }
  return false;
}

export default function ExamRunnerPage({
  params,
}: {
  params: Promise<{ attemptId: string }>;
}) {
  const { attemptId } = use(params);
  const router = useRouter();
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [reviewFlags, setReviewFlags] = useState<Record<string, boolean>>({});
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const autoSubmittedRef = useRef(false);
  const questionStartRef = useRef<number>(Date.now());

  const attemptQuery = useQuery({
    queryKey: ['student', 'exam-attempt', attemptId],
    queryFn: () => fetchAttemptState(attemptId),
    retry: false,
  });

  useEffect(() => {
    const data = attemptQuery.data;
    if (!data) return;

    const initialAnswers: Record<string, unknown> = {};
    const initialReviews: Record<string, boolean> = {};
    for (const ans of data.answers) {
      if (ans.selectedAnswer !== null && ans.selectedAnswer !== undefined) {
        initialAnswers[ans.questionId] = ans.selectedAnswer;
      }
      if (ans.isMarkedForReview) {
        initialReviews[ans.questionId] = true;
      }
    }
    setAnswers(initialAnswers);
    setReviewFlags(initialReviews);

    const deadlineMs = new Date(data.serverDeadline).getTime();
    setRemainingSeconds(Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000)));
  }, [attemptQuery.data]);

  const submitMutation = useMutation({
    mutationFn: (autoSubmitted: boolean) => submitAttempt(attemptId, autoSubmitted),
    onSuccess: () => {
      router.replace(`/student/exams/results/${attemptId}`);
    },
  });

  const triggerAutoSubmit = useCallback(() => {
    if (autoSubmittedRef.current) return;
    autoSubmittedRef.current = true;
    submitMutation.mutate(true);
  }, [submitMutation]);

  useEffect(() => {
    const data = attemptQuery.data;
    if (!data) return;
    const deadlineMs = new Date(data.serverDeadline).getTime();

    const interval = setInterval(() => {
      const next = Math.max(0, Math.floor((deadlineMs - Date.now()) / 1000));
      setRemainingSeconds(next);
      if (next <= 0) {
        clearInterval(interval);
        triggerAutoSubmit();
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [attemptQuery.data, triggerAutoSubmit]);

  const persistAnswer = async (
    questionId: string,
    nextAnswer?: unknown,
    nextReview?: boolean,
  ) => {
    setSaveStatus('saving');
    const spent = Math.max(0, Math.floor((Date.now() - questionStartRef.current) / 1000));
    try {
      await saveAttemptAnswer(attemptId, {
        questionId,
        ...(nextAnswer !== undefined ? { selectedAnswer: nextAnswer } : {}),
        ...(nextReview !== undefined ? { isMarkedForReview: nextReview } : {}),
        timeSpentSeconds: spent,
      });
      questionStartRef.current = Date.now();
      setSaveStatus('saved');
    } catch {
      setSaveStatus('error');
    }
  };

  const data = attemptQuery.data;
  const activeQuestion = data?.questions[currentIdx] ?? null;

  return (
    <AuthGuard loginPath="/login">
      <div className="min-h-screen bg-background">
        {attemptQuery.isLoading ? (
          <div className="mx-auto max-w-5xl p-8">
            <Skeleton className="h-96 w-full" />
          </div>
        ) : attemptQuery.isError ? (
          <div className="mx-auto max-w-xl p-8">
            <Alert variant="destructive">
              <p>
                {attemptQuery.error instanceof Error
                  ? attemptQuery.error.message
                  : 'Unable to load examination.'}
              </p>
              <Button
                className="mt-4"
                size="sm"
                onClick={() => router.replace(`/student/exams/results/${attemptId}`)}
              >
                Check Result Status
              </Button>
            </Alert>
          </div>
        ) : data && activeQuestion ? (
          <>
            <header className="sticky top-0 z-30 border-b bg-card px-4 py-3 sm:px-6">
              <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-base font-bold sm:text-lg">{data.test.title}</h1>
                  <p className="text-xs text-muted-foreground">
                    Attempt #{data.attemptNumber} ·{' '}
                    {saveStatus === 'saving'
                      ? 'Saving...'
                      : saveStatus === 'saved'
                        ? 'All changes saved'
                        : saveStatus === 'error'
                          ? 'Save warning (retrying on next action)'
                          : 'Autosave active'}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div
                    className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 font-mono text-sm font-bold ${
                      (remainingSeconds ?? 0) <= 120
                        ? 'border-destructive/50 bg-destructive/10 text-destructive'
                        : 'bg-muted/40 text-foreground'
                    }`}
                  >
                    <Clock className="h-4 w-4" />
                    <span>{formatCountdown(remainingSeconds ?? data.remainingSeconds)}</span>
                  </div>
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={() => setConfirmSubmit(true)}
                    disabled={submitMutation.isPending}
                  >
                    <Send className="h-4 w-4" />
                    Submit Exam
                  </Button>
                </div>
              </div>
            </header>

            {confirmSubmit ? (
              <div className="mx-auto max-w-3xl px-4 pt-4">
                <Alert variant="warning">
                  <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
                    <p>
                      Submit examination now? You answered{' '}
                      <strong>
                        {data.questions.filter((q) => hasAnswerValue(answers[q.questionId])).length}
                      </strong>{' '}
                      of <strong>{data.questions.length}</strong> questions.
                    </p>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="destructive"
                        onClick={() => submitMutation.mutate(false)}
                        disabled={submitMutation.isPending}
                      >
                        {submitMutation.isPending ? 'Submitting...' : 'Confirm Submit'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setConfirmSubmit(false)}
                      >
                        Continue Exam
                      </Button>
                    </div>
                  </div>
                </Alert>
              </div>
            ) : null}

            <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-8">
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="default">
                          Question {currentIdx + 1} of {data.questions.length}
                        </Badge>
                        {activeQuestion.sectionTitle ? (
                          <Badge variant="secondary">{activeQuestion.sectionTitle}</Badge>
                        ) : null}
                      </div>
                      <span className="text-xs text-muted-foreground">
                        +{activeQuestion.marks} / -{activeQuestion.negativeMarks}
                      </span>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-5">
                    {activeQuestion.passageText ? (
                      <div className="rounded-lg border bg-muted/30 p-4 text-sm">
                        <p className="mb-1 text-xs font-semibold uppercase text-muted-foreground">
                          Passage
                        </p>
                        <MathText text={activeQuestion.passageText} />
                      </div>
                    ) : null}

                    <div className="text-base font-medium leading-relaxed">
                      <MathText text={activeQuestion.questionText} />
                    </div>

                    {activeQuestion.questionType === 'SINGLE_MCQ' ||
                    activeQuestion.questionType === 'PASSAGE_BASED' ? (
                      <div className="space-y-2.5">
                        {activeQuestion.options.map((opt) => {
                          const currentVal = answers[activeQuestion.questionId] as
                            | { key?: string }
                            | undefined;
                          const selected = currentVal?.key === opt.optionKey;
                          return (
                            <label
                              key={opt.optionKey}
                              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition ${
                                selected ? 'border-primary bg-primary/5' : 'hover:bg-muted/40'
                              }`}
                            >
                              <input
                                type="radio"
                                name={`q-${activeQuestion.questionId}`}
                                checked={selected}
                                onChange={() => {
                                  const payload = { key: opt.optionKey };
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [activeQuestion.questionId]: payload,
                                  }));
                                  void persistAnswer(activeQuestion.questionId, payload);
                                }}
                                className="mt-0.5"
                              />
                              <span>
                                <strong className="mr-2">{opt.optionKey}.</strong>
                                <MathText text={opt.optionText} />
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : activeQuestion.questionType === 'MULTI_MCQ' ? (
                      <div className="space-y-2.5">
                        {activeQuestion.options.map((opt) => {
                          const currentVal = answers[activeQuestion.questionId] as
                            | { keys?: string[] }
                            | undefined;
                          const keys = currentVal?.keys ?? [];
                          const checked = keys.includes(opt.optionKey);
                          return (
                            <label
                              key={opt.optionKey}
                              className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm transition ${
                                checked ? 'border-primary bg-primary/5' : 'hover:bg-muted/40'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => {
                                  const nextKeys = checked
                                    ? keys.filter((k) => k !== opt.optionKey)
                                    : [...keys, opt.optionKey];
                                  const payload = { keys: nextKeys };
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [activeQuestion.questionId]: payload,
                                  }));
                                  void persistAnswer(activeQuestion.questionId, payload);
                                }}
                                className="mt-0.5"
                              />
                              <span>
                                <strong className="mr-2">{opt.optionKey}.</strong>
                                <MathText text={opt.optionText} />
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    ) : activeQuestion.questionType === 'TRUE_FALSE' ? (
                      <div className="flex gap-3">
                        {[true, false].map((boolVal) => {
                          const currentVal = answers[activeQuestion.questionId] as
                            | { value?: boolean }
                            | undefined;
                          const selected = currentVal?.value === boolVal;
                          return (
                            <Button
                              key={String(boolVal)}
                              type="button"
                              variant={selected ? 'default' : 'outline'}
                              onClick={() => {
                                const payload = { value: boolVal };
                                setAnswers((prev) => ({
                                  ...prev,
                                  [activeQuestion.questionId]: payload,
                                }));
                                void persistAnswer(activeQuestion.questionId, payload);
                              }}
                            >
                              {boolVal ? 'True' : 'False'}
                            </Button>
                          );
                        })}
                      </div>
                    ) : activeQuestion.questionType === 'NUMERICAL' ? (
                      <div className="max-w-xs space-y-1.5">
                        <Input
                          type="number"
                          step="any"
                          placeholder="Enter numerical answer"
                          value={String(
                            (answers[activeQuestion.questionId] as { value?: unknown } | undefined)
                              ?.value ?? '',
                          )}
                          onChange={(e) => {
                            const val = e.target.value;
                            const payload = val === '' ? null : { value: Number(val) };
                            setAnswers((prev) => ({
                              ...prev,
                              [activeQuestion.questionId]: payload,
                            }));
                            void persistAnswer(activeQuestion.questionId, payload);
                          }}
                        />
                      </div>
                    ) : (
                      <div className="max-w-md space-y-1.5">
                        <Input
                          placeholder="Enter your answer"
                          value={String(
                            (answers[activeQuestion.questionId] as { text?: string } | undefined)
                              ?.text ?? '',
                          )}
                          onChange={(e) => {
                            const val = e.target.value;
                            const payload = val === '' ? null : { text: val };
                            setAnswers((prev) => ({
                              ...prev,
                              [activeQuestion.questionId]: payload,
                            }));
                            void persistAnswer(activeQuestion.questionId, payload);
                          }}
                        />
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-4">
                      <div className="flex flex-wrap gap-2">
                        {data.test.allowMarkForReview ? (
                          <Button
                            type="button"
                            size="sm"
                            variant={reviewFlags[activeQuestion.questionId] ? 'default' : 'outline'}
                            onClick={() => {
                              const nextReview = !reviewFlags[activeQuestion.questionId];
                              setReviewFlags((prev) => ({
                                ...prev,
                                [activeQuestion.questionId]: nextReview,
                              }));
                              void persistAnswer(activeQuestion.questionId, undefined, nextReview);
                            }}
                          >
                            <Flag className="h-3.5 w-3.5" />
                            {reviewFlags[activeQuestion.questionId]
                              ? 'Marked for Review'
                              : 'Mark for Review'}
                          </Button>
                        ) : null}

                        {data.test.allowAnswerChange ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setAnswers((prev) => ({
                                ...prev,
                                [activeQuestion.questionId]: null,
                              }));
                              void persistAnswer(activeQuestion.questionId, null);
                            }}
                          >
                            Clear Response
                          </Button>
                        ) : null}
                      </div>

                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={currentIdx === 0}
                          onClick={() => {
                            questionStartRef.current = Date.now();
                            setCurrentIdx((i) => Math.max(0, i - 1));
                          }}
                        >
                          Previous
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          disabled={currentIdx >= data.questions.length - 1}
                          onClick={() => {
                            questionStartRef.current = Date.now();
                            setCurrentIdx((i) => Math.min(data.questions.length - 1, i + 1));
                          }}
                        >
                          Next
                        </Button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              </div>

              <Card className="lg:col-span-4">
                <CardHeader>
                  <CardTitle className="text-base">Question Palette</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-5 gap-2">
                    {data.questions.map((q, idx) => {
                      const answered = hasAnswerValue(answers[q.questionId]);
                      const reviewed = Boolean(reviewFlags[q.questionId]);
                      const isCurrent = idx === currentIdx;

                      let cls = 'border bg-background text-foreground';
                      if (reviewed) cls = 'border-amber-400 bg-amber-100 text-amber-900';
                      else if (answered) cls = 'border-emerald-500 bg-emerald-100 text-emerald-900';

                      return (
                        <button
                          key={q.questionId}
                          type="button"
                          onClick={() => {
                            questionStartRef.current = Date.now();
                            setCurrentIdx(idx);
                          }}
                          className={`h-10 rounded-md text-sm font-semibold transition ${cls} ${
                            isCurrent ? 'ring-2 ring-primary ring-offset-1' : ''
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>

                  <div className="space-y-1.5 border-t pt-3 text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded border border-emerald-500 bg-emerald-100" />
                      <span>Answered</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded border border-amber-400 bg-amber-100" />
                      <span>Marked for Review</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 rounded border bg-background" />
                      <span>Unanswered</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </main>
          </>
        ) : null}
      </div>
    </AuthGuard>
  );
}
