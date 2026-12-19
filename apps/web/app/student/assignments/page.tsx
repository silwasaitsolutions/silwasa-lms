'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { StudentAssignmentItem } from '@lms/shared';
import { FileText, Send } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClientError } from '@/lib/apiClient';
import { studentPortalService } from '@/services/studentPortal.service';

export default function StudentAssignmentsPage() {
  const queryClient = useQueryClient();
  const [activeAssignment, setActiveAssignment] = useState<StudentAssignmentItem | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [attachmentUrl, setAttachmentUrl] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const listQuery = useQuery({
    queryKey: ['student', 'assignments'],
    queryFn: studentPortalService.listAssignments,
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      studentPortalService.submitAssignment(activeAssignment!.id, {
        submissionText: submissionText.trim() || undefined,
        attachmentUrl: attachmentUrl.trim() || null,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Assignment submitted successfully.' });
      setActiveAssignment(null);
      setSubmissionText('');
      setAttachmentUrl('');
      void queryClient.invalidateQueries({ queryKey: ['student', 'assignments'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Submission failed.',
      });
    },
  });

  const items = listQuery.data ?? [];

  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Course Assignments</h1>
          <p className="text-sm text-muted-foreground">
            Submit coursework for your enrolled courses and review instructor feedback.
          </p>
        </div>

        {feedback ? (
          <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
            {feedback.text}
          </Alert>
        ) : null}

        {activeAssignment ? (
          <Card className="border-primary/40">
            <CardHeader>
              <CardTitle>Submit: {activeAssignment.title}</CardTitle>
              <CardDescription>Course: {activeAssignment.courseTitle}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-md bg-muted/50 p-3 text-sm">
                <p className="font-medium">Instructions</p>
                <p className="mt-1 whitespace-pre-wrap text-muted-foreground">
                  {activeAssignment.instructions}
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="asg-text">Written Response / Answer</Label>
                <textarea
                  id="asg-text"
                  rows={5}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={submissionText}
                  onChange={(e) => setSubmissionText(e.target.value)}
                  placeholder="Write your solution or notes here..."
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="asg-url">Attachment URL (optional PDF / Drive / GitHub link)</Label>
                <Input
                  id="asg-url"
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  disabled={
                    submitMutation.isPending || (!submissionText.trim() && !attachmentUrl.trim())
                  }
                  onClick={() => submitMutation.mutate()}
                >
                  <Send className="h-4 w-4" />
                  {submitMutation.isPending ? 'Submitting...' : 'Submit Assignment'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setActiveAssignment(null)}
                >
                  Cancel
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : null}

        {listQuery.isLoading ? (
          <Skeleton className="h-56 w-full" />
        ) : listQuery.isError ? (
          <Alert variant="destructive">Failed to load assignments.</Alert>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <FileText className="h-10 w-10 text-muted-foreground" />
              <p className="font-medium">No assignments found</p>
              <p className="text-sm text-muted-foreground">
                Assignments from your active enrolled courses will appear here.
              </p>
              <Button asChild size="sm" variant="outline">
                <Link href="/student/courses">Go to My Courses</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-4">
            {items.map((item) => {
              const sub = item.submission;
              const isGraded = Boolean(sub?.gradedAt);
              return (
                <Card key={item.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">{item.title}</CardTitle>
                        <CardDescription>
                          {item.courseTitle} · Max Marks: {item.maxMarks}
                          {item.dueDate
                            ? ` · Due: ${new Date(item.dueDate).toLocaleDateString()}`
                            : ''}
                        </CardDescription>
                      </div>
                      <Badge variant={isGraded ? 'success' : sub ? 'secondary' : 'warning'}>
                        {isGraded ? 'Graded' : sub ? 'Submitted' : 'Pending'}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    <p className="text-muted-foreground">{item.instructions}</p>

                    {sub ? (
                      <div className="space-y-1.5 rounded-md bg-muted/50 p-3 text-xs">
                        <p>
                          <strong>Submitted:</strong> {new Date(sub.submittedAt).toLocaleString()}
                        </p>
                        {sub.submissionText ? <p>{sub.submissionText}</p> : null}
                        {sub.attachmentUrl ? (
                          <p>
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
                        {isGraded ? (
                          <div className="border-t pt-2 text-emerald-700 dark:text-emerald-400">
                            <p>
                              <strong>Score:</strong> {sub.marksObtained} / {item.maxMarks}
                            </p>
                            {sub.feedback ? <p>Feedback: {sub.feedback}</p> : null}
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {!isGraded ? (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setActiveAssignment(item);
                          setSubmissionText(sub?.submissionText ?? '');
                          setAttachmentUrl(sub?.attachmentUrl ?? '');
                        }}
                      >
                        {sub ? 'Update Submission' : 'Submit Work'}
                      </Button>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
