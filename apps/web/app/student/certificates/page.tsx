'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { StudentCertificateItem } from '@lms/shared';
import { Award, ExternalLink, Printer } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClientError } from '@/lib/apiClient';
import { studentPortalService } from '@/services/studentPortal.service';

export default function StudentCertificatesPage() {
  const queryClient = useQueryClient();
  const [selectedCert, setSelectedCert] = useState<StudentCertificateItem | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const certQuery = useQuery({
    queryKey: ['student', 'certificates'],
    queryFn: studentPortalService.listCertificates,
  });

  const claimMutation = useMutation({
    mutationFn: (courseId: string) => studentPortalService.claimCourseCertificate(courseId),
    onSuccess: (issued) => {
      setFeedback({
        type: 'success',
        text: `Certificate ${issued.certificateNumber} issued!`,
      });
      setSelectedCert(issued);
      void queryClient.invalidateQueries({ queryKey: ['student', 'certificates'] });
      void queryClient.invalidateQueries({ queryKey: ['student', 'overview'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Unable to generate certificate.',
      });
    },
  });

  const issued = certQuery.data?.issued ?? [];
  const eligible = certQuery.data?.eligibleCourses ?? [];

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <h1 className="text-2xl font-bold">My Certificates</h1>
            <p className="text-sm text-muted-foreground">
              Claim completion certificates and print or save official PDF copies.
            </p>
          </div>
          <Button asChild variant="outline" size="sm">
            <Link href="/certificates/verify">
              <ExternalLink className="h-4 w-4" />
              Public Verification Portal
            </Link>
          </Button>
        </div>

        {feedback ? (
          <Alert
            className="print:hidden"
            variant={feedback.type === 'success' ? 'success' : 'destructive'}
          >
            {feedback.text}
          </Alert>
        ) : null}

        {selectedCert ? (
          <Card className="border-2 border-primary/50 bg-card p-8 text-center print:border-4 print:shadow-none">
            <div className="mx-auto max-w-2xl space-y-4">
              <Award className="mx-auto h-12 w-12 text-primary" />
              <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                {selectedCert.templateName}
              </p>
              <h2 className="text-3xl font-bold tracking-tight">Certificate of Completion</h2>
              <p className="text-sm text-muted-foreground">This certifies that</p>
              <p className="text-2xl font-semibold text-primary">{selectedCert.studentName}</p>
              <p className="text-sm text-muted-foreground">has successfully completed</p>
              <p className="text-xl font-bold">{selectedCert.title}</p>

              <div className="flex flex-wrap justify-center gap-8 border-t pt-4 text-xs text-muted-foreground">
                <div>
                  <p className="font-semibold text-foreground">Certificate ID</p>
                  <p className="font-mono">{selectedCert.certificateNumber}</p>
                </div>
                <div>
                  <p className="font-semibold text-foreground">Issued Date</p>
                  <p>{new Date(selectedCert.issuedAt).toLocaleDateString()}</p>
                </div>
                {selectedCert.expiresAt ? (
                  <div>
                    <p className="font-semibold text-foreground">Valid Until</p>
                    <p>{new Date(selectedCert.expiresAt).toLocaleDateString()}</p>
                  </div>
                ) : null}
              </div>

              <div className="flex justify-center gap-2 pt-3 print:hidden">
                <Button type="button" onClick={() => window.print()}>
                  <Printer className="h-4 w-4" />
                  Print / Save PDF
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setSelectedCert(null)}
                >
                  Close Preview
                </Button>
              </div>
            </div>
          </Card>
        ) : null}

        {eligible.length > 0 ? (
          <Card className="border-emerald-500/40 print:hidden">
            <CardHeader>
              <CardTitle className="text-lg">Eligible Courses Ready for Certificate</CardTitle>
              <CardDescription>
                You have reached 100% progress on these courses.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {eligible.map((course) => (
                <div
                  key={course.courseId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-3"
                >
                  <div>
                    <p className="font-medium">{course.courseTitle}</p>
                    <p className="text-xs text-muted-foreground">100% Completed</p>
                  </div>
                  <Button
                    size="sm"
                    disabled={claimMutation.isPending}
                    onClick={() => claimMutation.mutate(course.courseId)}
                  >
                    <Award className="h-4 w-4" />
                    {claimMutation.isPending ? 'Generating...' : 'Claim Certificate'}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        ) : null}

        {certQuery.isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : issued.length === 0 ? (
          <Card className="print:hidden">
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <Award className="h-10 w-10 text-muted-foreground" />
              <p className="font-medium">No issued certificates yet</p>
              <p className="text-sm text-muted-foreground">
                Complete a certificate-enabled course to unlock your downloadable credential.
              </p>
              <Button asChild size="sm" variant="outline">
                <Link href="/student/courses">Continue Learning</Link>
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 print:hidden">
            {issued.map((cert) => (
              <Card key={cert.id}>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="success">{cert.itemType}</Badge>
                    <span className="font-mono text-xs text-muted-foreground">
                      {cert.certificateNumber}
                    </span>
                  </div>
                  <CardTitle className="pt-1 text-lg">{cert.title}</CardTitle>
                  <CardDescription>
                    Issued {new Date(cert.issuedAt).toLocaleDateString()}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex gap-2">
                  <Button size="sm" onClick={() => setSelectedCert(cert)}>
                    <Printer className="h-4 w-4" />
                    View &amp; Print PDF
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link
                      href={`/certificates/verify?id=${encodeURIComponent(cert.certificateNumber)}`}
                    >
                      Verify Link
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
