'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PERMISSIONS,
  type QuestionDifficultyKind,
  type QuestionTypeKind,
} from '@lms/shared';
import { Download, Plus, Search, Trash2, Upload } from 'lucide-react';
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
import { fetchAdminSubjects } from '@/services/courses.service';
import {
  createAdminQuestion,
  deleteAdminQuestion,
  fetchAdminQuestions,
  importQuestionsCsv,
} from '@/services/exams.service';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export default function AdminQuestionBankPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Question form state
  const [questionType, setQuestionType] = useState<QuestionTypeKind>('SINGLE_MCQ');
  const [difficulty, setDifficulty] = useState<QuestionDifficultyKind>('MEDIUM');
  const [subjectId, setSubjectId] = useState('');
  const [topicId, setTopicId] = useState('');
  const [passageText, setPassageText] = useState('');
  const [questionText, setQuestionText] = useState('');
  const [optionA, setOptionA] = useState('');
  const [optionB, setOptionB] = useState('');
  const [optionC, setOptionC] = useState('');
  const [optionD, setOptionD] = useState('');
  const [answerInput, setAnswerInput] = useState('A');
  const [explanation, setExplanation] = useState('');
  const [marks, setMarks] = useState('4');
  const [negativeMarks, setNegativeMarks] = useState('1');

  const questionsQuery = useQuery({
    queryKey: ['admin', 'questions', page, search, subjectFilter, typeFilter, difficultyFilter],
    queryFn: () =>
      fetchAdminQuestions({
        page,
        limit: 15,
        search: search || undefined,
        subjectId: subjectFilter || undefined,
        questionType: typeFilter || undefined,
        difficulty: difficultyFilter || undefined,
      }),
  });

  const subjectsQuery = useQuery({
    queryKey: ['admin', 'subjects'],
    queryFn: fetchAdminSubjects,
  });

  const createMutation = useMutation({
    mutationFn: createAdminQuestion,
    onSuccess: () => {
      setShowCreate(false);
      setQuestionText('');
      setPassageText('');
      setOptionA('');
      setOptionB('');
      setOptionC('');
      setOptionD('');
      setExplanation('');
      setFeedback({ type: 'success', text: 'Question added to Question Bank.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create question.',
      });
    },
  });

  const importMutation = useMutation({
    mutationFn: importQuestionsCsv,
    onSuccess: (res) => {
      setFeedback({
        type: res.errors.length > 0 ? 'error' : 'success',
        text: `Imported ${res.importedCount} question(s).${
          res.errors.length > 0 ? ` ${res.errors.length} row(s) had validation errors.` : ''
        }`,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'CSV import failed.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminQuestion,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['admin', 'questions'] });
    },
  });

  const selectedSubject = subjectsQuery.data?.find((s) => s.id === subjectId);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const options =
      questionType === 'SINGLE_MCQ' ||
      questionType === 'MULTI_MCQ' ||
      questionType === 'PASSAGE_BASED'
        ? [
            { optionKey: 'A', optionText: optionA, displayOrder: 0 },
            { optionKey: 'B', optionText: optionB, displayOrder: 1 },
            ...(optionC ? [{ optionKey: 'C', optionText: optionC, displayOrder: 2 }] : []),
            ...(optionD ? [{ optionKey: 'D', optionText: optionD, displayOrder: 3 }] : []),
          ].map((o) => ({
            ...o,
            isCorrect:
              questionType === 'MULTI_MCQ'
                ? answerInput
                    .split(',')
                    .map((k) => k.trim().toUpperCase())
                    .includes(o.optionKey)
                : answerInput.trim().toUpperCase() === o.optionKey,
          }))
        : [];

    let correctAnswer: unknown;
    if (questionType === 'SINGLE_MCQ' || questionType === 'PASSAGE_BASED') {
      correctAnswer = { key: answerInput.trim().toUpperCase() };
    } else if (questionType === 'MULTI_MCQ') {
      correctAnswer = {
        keys: answerInput
          .split(',')
          .map((k) => k.trim().toUpperCase())
          .filter(Boolean),
      };
    } else if (questionType === 'TRUE_FALSE') {
      correctAnswer = { value: answerInput.trim().toLowerCase() === 'true' };
    } else if (questionType === 'FILL_BLANK') {
      correctAnswer = {
        accepted: answerInput
          .split('|')
          .map((s) => s.trim())
          .filter(Boolean),
      };
    } else if (questionType === 'NUMERICAL') {
      correctAnswer = { value: Number(answerInput), tolerance: 0 };
    } else {
      try {
        correctAnswer = JSON.parse(answerInput);
      } catch {
        setFeedback({ type: 'error', text: 'Match pairs must be valid JSON array.' });
        return;
      }
    }

    createMutation.mutate({
      subjectId: subjectId || null,
      topicId: topicId || null,
      questionType,
      difficulty,
      questionText,
      passageText: passageText || null,
      options,
      correctAnswer,
      explanation: explanation || null,
      marks: Number(marks || 1),
      negativeMarks: Number(negativeMarks || 0),
    });
  };

  const downloadCsvTemplate = () => {
    const csv =
      'questionType,difficulty,questionText,optionA,optionB,optionC,optionD,correctAnswer,explanation,marks,negativeMarks,language,tags\n' +
      'SINGLE_MCQ,MEDIUM,"What is the value of $\\\\sqrt{144}$?",10,11,12,14,C,"12 * 12 = 144",4,1,English,math|algebra\n' +
      'NUMERICAL,EASY,"Acceleration due to gravity (m/s^2)?",,,,,9.8,"Standard g",4,0,English,physics\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'question-bank-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.QUESTION_BANK_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Question Bank</h1>
              <p className="text-sm text-muted-foreground">
                Reusable questions supporting 7 formats, KaTeX math (`$...$`), and validated CSV
                import/export.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={downloadCsvTemplate}>
                <Download className="h-4 w-4" />
                CSV Template
              </Button>
              <Button asChild size="sm" variant="outline">
                <a href={`${API_BASE}/admin/questions/export-csv`} target="_blank" rel="noreferrer">
                  <Download className="h-4 w-4" />
                  Export CSV
                </a>
              </Button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border bg-card px-3 py-2 text-sm font-medium hover:bg-muted">
                <Upload className="h-4 w-4" />
                <span>Import CSV</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      importMutation.mutate(file);
                      e.target.value = '';
                    }
                  }}
                />
              </label>
              <Button size="sm" onClick={() => setShowCreate((p) => !p)}>
                <Plus className="h-4 w-4" />
                {showCreate ? 'Close' : 'Add Question'}
              </Button>
            </div>
          </div>

          {feedback ? (
            <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
              {feedback.text}
            </Alert>
          ) : null}

          {showCreate ? (
            <Card>
              <CardHeader>
                <CardTitle>Create Question</CardTitle>
                <CardDescription>
                  Wrap inline math in <code>$x^2$</code> or display math in <code>$$...$$</code>.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleCreateSubmit} className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-4">
                    <div className="space-y-1">
                      <Label>Question Type</Label>
                      <select
                        value={questionType}
                        onChange={(e) => {
                          const nextType = e.target.value as QuestionTypeKind;
                          setQuestionType(nextType);
                          if (nextType === 'TRUE_FALSE') setAnswerInput('true');
                          else if (nextType === 'SINGLE_MCQ' || nextType === 'PASSAGE_BASED')
                            setAnswerInput('A');
                          else if (nextType === 'MULTI_MCQ') setAnswerInput('A,B');
                          else if (nextType === 'MATCH_FOLLOWING')
                            setAnswerInput('{"pairs":[{"left":"1","right":"A"}]}');
                          else setAnswerInput('');
                        }}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="SINGLE_MCQ">Single Correct MCQ</option>
                        <option value="MULTI_MCQ">Multiple Correct MCQ</option>
                        <option value="TRUE_FALSE">True / False</option>
                        <option value="FILL_BLANK">Fill in the Blanks</option>
                        <option value="NUMERICAL">Numerical Answer</option>
                        <option value="MATCH_FOLLOWING">Match the Following</option>
                        <option value="PASSAGE_BASED">Passage-Based</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Difficulty</Label>
                      <select
                        value={difficulty}
                        onChange={(e) => setDifficulty(e.target.value as QuestionDifficultyKind)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="EASY">EASY</option>
                        <option value="MEDIUM">MEDIUM</option>
                        <option value="HARD">HARD</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Subject</Label>
                      <select
                        value={subjectId}
                        onChange={(e) => {
                          setSubjectId(e.target.value);
                          setTopicId('');
                        }}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="">None</option>
                        {subjectsQuery.data?.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Topic</Label>
                      <select
                        value={topicId}
                        onChange={(e) => setTopicId(e.target.value)}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                      >
                        <option value="">None</option>
                        {selectedSubject?.topics.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {questionType === 'PASSAGE_BASED' ? (
                    <div className="space-y-1">
                      <Label>Passage Text</Label>
                      <textarea
                        rows={3}
                        value={passageText}
                        onChange={(e) => setPassageText(e.target.value)}
                        className="w-full rounded-md border border-input bg-background p-2.5 text-sm"
                      />
                    </div>
                  ) : null}

                  <div className="space-y-1">
                    <Label>Question Text (supports KaTeX)</Label>
                    <textarea
                      rows={3}
                      value={questionText}
                      onChange={(e) => setQuestionText(e.target.value)}
                      className="w-full rounded-md border border-input bg-background p-2.5 text-sm"
                      required
                    />
                    {questionText ? (
                      <div className="rounded-md border bg-muted/30 p-2 text-sm">
                        <span className="mr-2 text-xs text-muted-foreground">Preview:</span>
                        <MathText text={questionText} />
                      </div>
                    ) : null}
                  </div>

                  {questionType === 'SINGLE_MCQ' ||
                  questionType === 'MULTI_MCQ' ||
                  questionType === 'PASSAGE_BASED' ? (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Input
                        placeholder="Option A *"
                        value={optionA}
                        onChange={(e) => setOptionA(e.target.value)}
                        required
                      />
                      <Input
                        placeholder="Option B *"
                        value={optionB}
                        onChange={(e) => setOptionB(e.target.value)}
                        required
                      />
                      <Input
                        placeholder="Option C"
                        value={optionC}
                        onChange={(e) => setOptionC(e.target.value)}
                      />
                      <Input
                        placeholder="Option D"
                        value={optionD}
                        onChange={(e) => setOptionD(e.target.value)}
                      />
                    </div>
                  ) : null}

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label>
                        Correct Answer (
                        {questionType === 'SINGLE_MCQ' || questionType === 'PASSAGE_BASED'
                          ? 'A/B/C/D'
                          : questionType === 'MULTI_MCQ'
                            ? 'A,C'
                            : questionType === 'TRUE_FALSE'
                              ? 'true/false'
                              : questionType === 'FILL_BLANK'
                                ? 'ans1|ans2'
                                : questionType === 'NUMERICAL'
                                  ? 'number'
                                  : 'JSON'}
                        )
                      </Label>
                      <Input
                        value={answerInput}
                        onChange={(e) => setAnswerInput(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Marks</Label>
                      <Input
                        type="number"
                        step="0.25"
                        value={marks}
                        onChange={(e) => setMarks(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Negative Marks</Label>
                      <Input
                        type="number"
                        step="0.25"
                        value={negativeMarks}
                        onChange={(e) => setNegativeMarks(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label>Explanation (shown after result publication)</Label>
                    <textarea
                      rows={2}
                      value={explanation}
                      onChange={(e) => setExplanation(e.target.value)}
                      className="w-full rounded-md border border-input bg-background p-2.5 text-sm"
                    />
                  </div>

                  <Button type="submit" disabled={createMutation.isPending}>
                    Save Question
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <div className="grid gap-3 md:grid-cols-4">
                <div className="relative">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Search questions..."
                    className="pl-9"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
                <select
                  aria-label="Filter by subject"
                  value={subjectFilter}
                  onChange={(e) => {
                    setSubjectFilter(e.target.value);
                    setPage(1);
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">All Subjects</option>
                  {subjectsQuery.data?.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter by type"
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">All Types</option>
                  <option value="SINGLE_MCQ">SINGLE_MCQ</option>
                  <option value="MULTI_MCQ">MULTI_MCQ</option>
                  <option value="TRUE_FALSE">TRUE_FALSE</option>
                  <option value="FILL_BLANK">FILL_BLANK</option>
                  <option value="NUMERICAL">NUMERICAL</option>
                  <option value="MATCH_FOLLOWING">MATCH_FOLLOWING</option>
                  <option value="PASSAGE_BASED">PASSAGE_BASED</option>
                </select>
                <select
                  aria-label="Filter by difficulty"
                  value={difficultyFilter}
                  onChange={(e) => {
                    setDifficultyFilter(e.target.value);
                    setPage(1);
                  }}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                >
                  <option value="">All Difficulties</option>
                  <option value="EASY">EASY</option>
                  <option value="MEDIUM">MEDIUM</option>
                  <option value="HARD">HARD</option>
                </select>
              </div>
            </CardHeader>
            <CardContent>
              {questionsQuery.isLoading ? (
                <Skeleton className="h-44 w-full" />
              ) : questionsQuery.data && questionsQuery.data.questions.length > 0 ? (
                <div className="space-y-3">
                  {questionsQuery.data.questions.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-start justify-between gap-4 rounded-lg border p-3 text-sm"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap gap-1.5">
                          <Badge variant="outline">{q.questionType}</Badge>
                          <Badge variant="secondary">{q.difficulty}</Badge>
                          {q.subjectName ? <Badge variant="secondary">{q.subjectName}</Badge> : null}
                          <span className="text-xs text-muted-foreground">
                            +{q.marks} / -{q.negativeMarks}
                          </span>
                        </div>
                        <p className="font-medium">
                          <MathText text={q.questionText} />
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => deleteMutation.mutate(q.id)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  <div className="flex items-center justify-between pt-2 text-sm text-muted-foreground">
                    <span>
                      Page {questionsQuery.data.meta.page} of {questionsQuery.data.meta.totalPages}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={page <= 1}
                        onClick={() => setPage((p) => p - 1)}
                      >
                        Previous
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={page >= questionsQuery.data.meta.totalPages}
                        onClick={() => setPage((p) => p + 1)}
                      >
                        Next
                      </Button>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  No questions in the bank yet.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
