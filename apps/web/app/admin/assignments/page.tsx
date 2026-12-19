'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminAssignmentSubmissionItem, AdminAssignmentSummary } from '@lms/shared';
import { ClipboardList, Plus, Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClientError } from '@/lib/apiClient';
import { fetchAdminCourses } from '@/services/courses.service';
import { phase9Service } from '@/services/phase9.service';

export default function AdminAssignmentsPage() {
  const queryClient = useQueryClient();
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [instructions, setInstructions] = useState('');
  const [maxMarks, setMaxMarks] = useState('100');
  const [dueDate, setDueDate] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Submissions drawer
  const [selectedAssignment, setSelectedAssignment] = useState<AdminAssignmentSummary | null>(null);
  const [gradingTarget, setGradingTarget] = useState<AdminAssignmentSubmissionItem | null>(null);
  const [gradeMarks, setGradeMarks] = useState('');
  const [gradeNote, setGradeNote] = useState('');

  const coursesQuery = useQuery({
    queryKey: ['admin', 'courses', 'for-assignments'],
    queryFn: () => fetchAdminCourses({ page: 1, limit: 100 }),
  });

  const assignmentsQuery = useQuery({
    queryKey: ['admin', 'assignments'],
    queryFn: () => phase9Service.listAssignments(),
  });

  const submissionsQuery = useQuery({
    queryKey: ['admin', 'assignment-submissions', selectedAssignment?.id],
    queryFn: () => phase9Service.listAssignmentSubmissions(selectedAssignment!.id),
    enabled: Boolean(selectedAssignment),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      phase9Service.createAssignment({
        courseId,
        title: title.trim(),
        instructions: instructions.trim(),
        maxMarks: Number(maxMarks) || 100,
        dueDate: dueDate ? new Date(dueDate).toISOString() : null,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Assignment created.' });
      setTitle('');
      setInstructions('');
      setDueDate('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'assignments'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to create assignment.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => phase9Service.deleteAssignment(id),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Assignment deleted.' });
      if (selectedAssignment) setSelectedAssignment(null);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'assignments'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Could not delete assignment.',
      });
    },
  });

  const gradeMutation = useMutation({
    mutationFn: () =>
      phase9Service.gradeSubmission(gradingTarget!.id, {
        marksObtained: Number(gradeMarks),
        feedback: gradeNote.trim() || null,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Submission graded & student notified.' });
      setGradingTarget(null);
      setGradeMarks('');
      setGradeNote('');
      void queryClient.invalidateQueries({
        queryKey: ['admin', 'assignment-submissions', selectedAssignment?.id],
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'assignments'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Grading failed.',
      });
    },
  });

  const courses = coursesQuery.data?.courses ?? [];
  const assignments = assignmentsQuery.data ?? [];

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Assignment Management &amp; Grading</h1>
          <p className="text-sm text-muted-foreground">
            Create course assignments and grade student submissions (instructors see their own
            assigned courses).
          </p>
        </div>

        {feedback ? (
          <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
            {feedback.text}
          </Alert>
        ) : null}

        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Plus className="h-4 w-4 text-primary" />
                Create Assignment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="a-course">Course</Label>
                <select
                  id="a-course"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                >
                  <option value="">Select course...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <Label htmlFor="a-title">Assignment Title</Label>
                <Input
                  id="a-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Week 1 Problem Set"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="a-inst">Instructions</Label>
                <textarea
                  id="a-inst"
                  rows={4}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="a-marks">Max Marks</Label>
                  <Input
                    id="a-marks"
                    type="number"
                    min="1"
                    value={maxMarks}
                    onChange={(e) => setMaxMarks(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="a-due">Due Date (optional)</Label>
                  <Input
                    id="a-due"
                    type="datetime-local"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>
              <Button
                type="button"
                className="w-full"
                disabled={!courseId || !title.trim() || !instructions.trim() || createMutation.isPending}
                onClick={() => createMutation.mutate()}
              >
                {createMutation.isPending ? 'Creating...' : 'Create Assignment'}
              </Button>
            </CardContent>
          </Card>

          <div className="space-y-6 lg:col-span-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <ClipboardList className="h-4 w-4 text-primary" />
                  Course Assignments
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {assignmentsQuery.isLoading ? (
                  <Skeleton className="h-44 w-full" />
                ) : assignments.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No assignments created yet.
                  </p>
                ) : (
                  <div className="divide-y rounded-md border text-sm">
                    {assignments.map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-3.5"
                      >
                        <div>
                          <p className="font-semibold">{a.title}</p>
                          <p className="text-xs text-muted-foreground">
                            {a.courseTitle} | Max {a.maxMarks} | Submissions: {a.submissionsCount} (
                            {a.gradedCount} graded)
                          </p>
                        </div>
                        <div className="flex gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedAssignment(a);
                              setGradingTarget(null);
                            }}
                          >
                            View Submissions
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              if (window.confirm(`Delete assignment "${a.title}"?`)) {
                                deleteMutation.mutate(a.id);
                              }
                            }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>

            {selectedAssignment ? (
              <Card className="border-primary/40">
                <CardHeader>
                  <CardTitle>Submissions — {selectedAssignment.title}</CardTitle>
                  <CardDescription>
                    Max Marks: {selectedAssignment.maxMarks}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  {gradingTarget ? (
                    <div className="space-y-3 rounded-md border bg-muted/40 p-4 text-sm">
                      <p className="font-semibold">
                        Grading: {gradingTarget.studentName} ({gradingTarget.studentEmail})
                      </p>
                      <div className="grid gap-3 sm:grid-cols-2">
                        <div className="space-y-1">
                          <Label htmlFor="g-marks">
                            Marks Obtained (0–{selectedAssignment.maxMarks})
                          </Label>
                          <Input
                            id="g-marks"
                            type="number"
                            min="0"
                            max={selectedAssignment.maxMarks}
                            value={gradeMarks}
                            onChange={(e) => setGradeMarks(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label htmlFor="g-note">Instructor Feedback</Label>
                          <Input
                            id="g-note"
                            value={gradeNote}
                            onChange={(e) => setGradeNote(e.target.value)}
                            placeholder="Well done!"
                          />
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={gradeMutation.isPending || gradeMarks === ''}
                          onClick={() => gradeMutation.mutate()}
                        >
                          {gradeMutation.isPending ? 'Saving...' : 'Save Grade'}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setGradingTarget(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : null}

                  {submissionsQuery.isLoading ? (
                    <Skeleton className="h-32 w-full" />
                  ) : (submissionsQuery.data ?? []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No student submissions yet.</p>
                  ) : (
                    <div className="divide-y rounded-md border text-sm">
                      {(submissionsQuery.data ?? []).map((sub) => (
                        <div key={sub.id} className="space-y-1.5 p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold">
                              {sub.studentName} ({sub.studentEmail})
                            </span>
                            <Badge variant={sub.gradedAt ? 'success' : 'warning'}>
                              {sub.gradedAt
                                ? `Graded: ${sub.marksObtained}/${selectedAssignment.maxMarks}`
                                : 'Pending Review'}
                            </Badge>
                          </div>
                          {sub.submissionText ? (
                            <p className="text-xs text-muted-foreground">{sub.submissionText}</p>
                          ) : null}
                          {sub.attachmentUrl ? (
                            <p className="text-xs">
                              Attachment:{' '}
                              <a
                                href={sub.attachmentUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="underline"
                              >
                                {sub.attachmentUrl}
                              </a>
                            </p>
                          ) : null}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setGradingTarget(sub);
                              setGradeMarks(
                                sub.marksObtained !== null ? String(sub.marksObtained) : '',
                              );
                              setGradeNote(sub.feedback ?? '');
                            }}
                          >
                            {sub.gradedAt ? 'Update Grade' : 'Grade Submission'}
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>
      </div>
    </AdminShell>
  );
}
