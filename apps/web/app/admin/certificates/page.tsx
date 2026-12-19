'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Plus, Trash2 } from 'lucide-react';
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

export default function AdminCertificatesPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'issued' | 'templates'>('issued');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Manual issuance state
  const [issueUserId, setIssueUserId] = useState('');
  const [issueTemplateId, setIssueTemplateId] = useState('');
  const [issueCourseId, setIssueCourseId] = useState('');

  // New template state
  const [tplName, setTplName] = useState('');
  const [tplTitle, setTplTitle] = useState('Certificate of Completion');
  const [tplSubtitle, setTplSubtitle] = useState(
    'This certifies that {{student_name}} has successfully completed {{item_title}}.',
  );
  const [tplValidityDays, setTplValidityDays] = useState('');
  const [tplDefault, setTplDefault] = useState(true);

  const templatesQuery = useQuery({
    queryKey: ['admin', 'certificate-templates'],
    queryFn: phase9Service.listCertificateTemplates,
  });

  const issuedQuery = useQuery({
    queryKey: ['admin', 'certificates', page, search],
    queryFn: () => phase9Service.listIssuedCertificates(page, 15, search),
  });

  const coursesQuery = useQuery({
    queryKey: ['admin', 'courses', 'for-certs'],
    queryFn: () => fetchAdminCourses({ page: 1, limit: 100 }),
  });

  const createTplMutation = useMutation({
    mutationFn: () =>
      phase9Service.createCertificateTemplate({
        name: tplName.trim(),
        titleText: tplTitle.trim(),
        subtitleText: tplSubtitle.trim(),
        validityDays: tplValidityDays ? Number(tplValidityDays) : null,
        isDefault: tplDefault,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Certificate template created.' });
      setTplName('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'certificate-templates'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to create template.',
      });
    },
  });

  const issueMutation = useMutation({
    mutationFn: () =>
      phase9Service.issueCertificateManual({
        userId: issueUserId.trim(),
        templateId: issueTemplateId || templatesQuery.data?.[0]?.id || '',
        courseId: issueCourseId || null,
      }),
    onSuccess: (created) => {
      setFeedback({
        type: 'success',
        text: `Issued certificate ${created.certificateNumber}.`,
      });
      setIssueUserId('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'certificates'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Certificate issuance failed.',
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) => phase9Service.revokeCertificate(id),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Certificate revoked.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'certificates'] });
    },
  });

  const templates = templatesQuery.data ?? [];
  const issued = issuedQuery.data?.data ?? [];
  const meta = issuedQuery.data?.meta;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Certificate Management</h1>
            <p className="text-sm text-muted-foreground">
              Design certificate templates and issue or revoke student completion certificates.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant={tab === 'issued' ? 'default' : 'outline'}
              onClick={() => setTab('issued')}
            >
              Issued Certificates
            </Button>
            <Button
              variant={tab === 'templates' ? 'default' : 'outline'}
              onClick={() => setTab('templates')}
            >
              Templates
            </Button>
          </div>
        </div>

        {feedback ? (
          <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
            {feedback.text}
          </Alert>
        ) : null}

        {tab === 'issued' ? (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Award className="h-4 w-4 text-primary" />
                  Issue Certificate Manually
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="ic-uid">Student User ID</Label>
                  <Input
                    id="ic-uid"
                    value={issueUserId}
                    onChange={(e) => setIssueUserId(e.target.value)}
                    placeholder="Student cuid..."
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ic-tpl">Template</Label>
                  <select
                    id="ic-tpl"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={issueTemplateId || templates[0]?.id || ''}
                    onChange={(e) => setIssueTemplateId(e.target.value)}
                  >
                    {templates.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name} {t.isDefault ? '(Default)' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ic-course">Course</Label>
                  <select
                    id="ic-course"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={issueCourseId}
                    onChange={(e) => setIssueCourseId(e.target.value)}
                  >
                    <option value="">Select course...</option>
                    {(coursesQuery.data?.courses ?? []).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </select>
                </div>
                <Button
                  type="button"
                  className="w-full"
                  disabled={!issueUserId.trim() || !issueCourseId || issueMutation.isPending}
                  onClick={() => issueMutation.mutate()}
                >
                  {issueMutation.isPending ? 'Issuing...' : 'Issue Certificate'}
                </Button>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle>Issued Certificates Ledger</CardTitle>
                  <Input
                    className="max-w-xs"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                    placeholder="Search ID, student..."
                  />
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                {issuedQuery.isLoading ? (
                  <Skeleton className="h-44 w-full" />
                ) : issued.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No issued certificates found.
                  </p>
                ) : (
                  <div className="divide-y rounded-md border text-sm">
                    {issued.map((c) => (
                      <div
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-2 p-3"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-semibold">{c.certificateNumber}</span>
                            <Badge variant="success">{c.itemType}</Badge>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {c.studentName} ({c.studentEmail}) · {c.title} ·{' '}
                            {new Date(c.issuedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => {
                            if (window.confirm(`Revoke ${c.certificateNumber}?`)) {
                              revokeMutation.mutate(c.id);
                            }
                          }}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                )}

                {meta && meta.totalPages > 1 ? (
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => p - 1)}
                    >
                      Prev
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page >= meta.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            </Card>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Plus className="h-4 w-4 text-primary" />
                  Create Certificate Template
                </CardTitle>
                <CardDescription>Placeholders: {'{{student_name}}'}, {'{{item_title}}'}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="space-y-1">
                  <Label htmlFor="ct-name">Template Name</Label>
                  <Input
                    id="ct-name"
                    value={tplName}
                    onChange={(e) => setTplName(e.target.value)}
                    placeholder="Gold Completion Certificate"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ct-title">Heading Text</Label>
                  <Input
                    id="ct-title"
                    value={tplTitle}
                    onChange={(e) => setTplTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ct-sub">Subtitle Template</Label>
                  <textarea
                    id="ct-sub"
                    rows={3}
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    value={tplSubtitle}
                    onChange={(e) => setTplSubtitle(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ct-val">Validity Days (blank = lifetime)</Label>
                  <Input
                    id="ct-val"
                    type="number"
                    min="1"
                    value={tplValidityDays}
                    onChange={(e) => setTplValidityDays(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={tplDefault}
                    onChange={(e) => setTplDefault(e.target.checked)}
                  />
                  <span>Set as Default Template</span>
                </label>
                <Button
                  type="button"
                  className="w-full"
                  disabled={!tplName.trim() || createTplMutation.isPending}
                  onClick={() => createTplMutation.mutate()}
                >
                  {createTplMutation.isPending ? 'Saving...' : 'Create Template'}
                </Button>
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>Saved Certificate Templates</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {templates.length === 0 ? (
                  <p className="py-8 text-center text-sm text-muted-foreground">
                    No templates configured yet.
                  </p>
                ) : (
                  <div className="divide-y rounded-md border text-sm">
                    {templates.map((t) => (
                      <div key={t.id} className="flex items-center justify-between p-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">{t.name}</span>
                            {t.isDefault ? <Badge variant="success">Default</Badge> : null}
                          </div>
                          <p className="text-xs text-muted-foreground">
                            Title: {t.layoutConfig.titleText ?? 'Certificate'} · Issued:{' '}
                            {t.certificatesCount} ·{' '}
                            {t.validityDays ? `${t.validityDays} days validity` : 'Lifetime'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
