'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { EmailTemplateSummary, SmtpEncryptionKind, SmtpProviderKind } from '@lms/shared';
import {
  CheckCircle2,
  Mail,
  Plus,
  RefreshCw,
  Send,
  Server,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClientError } from '@/lib/apiClient';
import { communicationsService } from '@/services/communications.service';

const SMTP_PRESETS: Record<
  SmtpProviderKind,
  { label: string; host: string; port: number; encryption: SmtpEncryptionKind; note: string }
> = {
  GMAIL: {
    label: 'Gmail SMTP',
    host: 'smtp.gmail.com',
    port: 587,
    encryption: 'TLS',
    note: 'Use a Google App Password (16 characters) instead of your Google login password.',
  },
  BREVO: {
    label: 'Brevo SMTP',
    host: 'smtp-relay.brevo.com',
    port: 587,
    encryption: 'TLS',
    note: 'Use your Brevo SMTP login email and generated SMTP master key.',
  },
  SENDGRID: {
    label: 'SendGrid SMTP',
    host: 'smtp.sendgrid.net',
    port: 587,
    encryption: 'TLS',
    note: 'Set Username to "apikey" and Password to your SendGrid API Key.',
  },
  CUSTOM: {
    label: 'Custom SMTP',
    host: '',
    port: 587,
    encryption: 'TLS',
    note: 'Connect any standard SMTP server using TLS (587), SSL (465), or unencrypted relay.',
  },
};

const PLACEHOLDERS = [
  '{{student_name}}',
  '{{student_email}}',
  '{{course_name}}',
  '{{test_series_name}}',
  '{{order_id}}',
  '{{amount}}',
  '{{verification_link}}',
  '{{reset_link}}',
  '{{otp_code}}',
];

type TabKey = 'smtp' | 'templates' | 'logs';

export default function AdminEmailPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<TabKey>('smtp');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // SMTP form state
  const [provider, setProvider] = useState<SmtpProviderKind>('GMAIL');
  const [isEnabled, setIsEnabled] = useState(false);
  const [host, setHost] = useState('smtp.gmail.com');
  const [port, setPort] = useState('587');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [encryption, setEncryption] = useState<SmtpEncryptionKind>('TLS');
  const [fromName, setFromName] = useState('LMS Platform');
  const [fromEmail, setFromEmail] = useState('');
  const [replyToEmail, setReplyToEmail] = useState('');
  const [testRecipient, setTestRecipient] = useState('');
  const [testSubject, setTestSubject] = useState('');

  // Templates state
  const [selectedTemplate, setSelectedTemplate] = useState<EmailTemplateSummary | null>(null);
  const [creatingTemplate, setCreatingTemplate] = useState(false);
  const [tplCode, setTplCode] = useState('');
  const [tplName, setTplName] = useState('');
  const [tplSubject, setTplSubject] = useState('');
  const [tplHtmlBody, setTplHtmlBody] = useState('');
  const [tplTextBody, setTplTextBody] = useState('');
  const [tplActive, setTplActive] = useState(true);

  // Logs state
  const [logsPage, setLogsPage] = useState(1);
  const [logStatusFilter, setLogStatusFilter] = useState('');
  const [logSearch, setLogSearch] = useState('');

  const configQuery = useQuery({
    queryKey: ['admin', 'email-config'],
    queryFn: communicationsService.getEmailConfig,
  });

  const templatesQuery = useQuery({
    queryKey: ['admin', 'email-templates'],
    queryFn: communicationsService.listEmailTemplates,
    enabled: activeTab === 'templates',
  });

  const logsQuery = useQuery({
    queryKey: ['admin', 'email-logs', logsPage, logStatusFilter, logSearch],
    queryFn: () => communicationsService.listEmailLogs(logsPage, 15, logStatusFilter, logSearch),
    enabled: activeTab === 'logs',
  });

  const config = configQuery.data;

  useEffect(() => {
    if (!config) return;
    setProvider(config.provider);
    setIsEnabled(config.isEnabled);
    setHost(config.host);
    setPort(String(config.port));
    setUsername(config.username);
    setPassword('');
    setEncryption(config.encryption);
    setFromName(config.fromName);
    setFromEmail(config.fromEmail);
    setReplyToEmail(config.replyToEmail ?? '');
  }, [config]);

  const applyPreset = (p: SmtpProviderKind) => {
    setProvider(p);
    if (p !== 'CUSTOM') {
      setHost(SMTP_PRESETS[p].host);
      setPort(String(SMTP_PRESETS[p].port));
      setEncryption(SMTP_PRESETS[p].encryption);
    }
    if (p === 'SENDGRID' && !username) {
      setUsername('apikey');
    }
  };

  const saveConfigMutation = useMutation({
    mutationFn: () =>
      communicationsService.saveEmailConfig({
        provider,
        isEnabled,
        host: host.trim(),
        port: Number(port) || 587,
        username: username.trim(),
        password: password.trim() || undefined,
        encryption,
        fromName: fromName.trim(),
        fromEmail: fromEmail.trim(),
        replyToEmail: replyToEmail.trim() || null,
      }),
    onSuccess: () => {
      setPassword('');
      setFeedback({
        type: 'success',
        text: 'SMTP configuration saved securely. Run Send Test Email to verify actual delivery.',
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'email-config'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to save SMTP configuration.',
      });
    },
  });

  const testEmailMutation = useMutation({
    mutationFn: () =>
      communicationsService.sendTestEmail({
        toEmail: testRecipient.trim(),
        subject: testSubject.trim() || undefined,
      }),
    onSuccess: () => {
      setFeedback({
        type: 'success',
        text: 'SMTP connection verified and test email delivered successfully.',
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'email-config'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'email-logs'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'SMTP verification test failed.',
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'email-config'] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'email-logs'] });
    },
  });

  const selectTemplateForEdit = (tpl: EmailTemplateSummary) => {
    setCreatingTemplate(false);
    setSelectedTemplate(tpl);
    setTplCode(tpl.code);
    setTplName(tpl.name);
    setTplSubject(tpl.subject);
    setTplHtmlBody(tpl.htmlBody);
    setTplTextBody(tpl.textBody);
    setTplActive(tpl.isActive);
  };

  const startNewTemplate = () => {
    setSelectedTemplate(null);
    setCreatingTemplate(true);
    setTplCode('');
    setTplName('');
    setTplSubject('');
    setTplHtmlBody('<p>Hello {{student_name}},</p>');
    setTplTextBody('Hello {{student_name}},');
    setTplActive(true);
  };

  const saveTemplateMutation = useMutation({
    mutationFn: () =>
      creatingTemplate
        ? communicationsService.createEmailTemplate({
            code: tplCode.trim().toLowerCase(),
            name: tplName.trim(),
            subject: tplSubject.trim(),
            htmlBody: tplHtmlBody,
            textBody: tplTextBody,
            isActive: tplActive,
          })
        : communicationsService.updateEmailTemplate(selectedTemplate!.id, {
            name: tplName.trim(),
            subject: tplSubject.trim(),
            htmlBody: tplHtmlBody,
            textBody: tplTextBody,
            isActive: tplActive,
          }),
    onSuccess: (saved) => {
      setFeedback({ type: 'success', text: `Template "${saved.code}" saved.` });
      setCreatingTemplate(false);
      setSelectedTemplate(saved);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'email-templates'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to save email template.',
      });
    },
  });

  const retryLogMutation = useMutation({
    mutationFn: (id: string) => communicationsService.retryEmailLog(id),
    onSuccess: (updated) => {
      setFeedback({
        type: updated.status === 'SENT' ? 'success' : 'error',
        text:
          updated.status === 'SENT'
            ? `Email to ${updated.toEmail} delivered successfully.`
            : `Retry finished with status ${updated.status}: ${updated.errorMessage ?? 'Check SMTP logs'}`,
      });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'email-logs'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Retry request failed.',
      });
    },
  });

  return (
    <AdminShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">SMTP &amp; Email Management</h1>
            <p className="text-sm text-muted-foreground">
              Configure Gmail, Brevo, SendGrid, or Custom SMTP, customize templates, and retry failed
              queue deliveries.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              type="button"
              variant={activeTab === 'smtp' ? 'default' : 'outline'}
              onClick={() => {
                setFeedback(null);
                setActiveTab('smtp');
              }}
            >
              <Server className="h-4 w-4" />
              SMTP Settings
            </Button>
            <Button
              type="button"
              variant={activeTab === 'templates' ? 'default' : 'outline'}
              onClick={() => {
                setFeedback(null);
                setActiveTab('templates');
              }}
            >
              <Mail className="h-4 w-4" />
              Templates
            </Button>
            <Button
              type="button"
              variant={activeTab === 'logs' ? 'default' : 'outline'}
              onClick={() => {
                setFeedback(null);
                setActiveTab('logs');
              }}
            >
              <RefreshCw className="h-4 w-4" />
              Email Logs
            </Button>
          </div>
        </div>

        {feedback ? (
          <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
            {feedback.text}
          </Alert>
        ) : null}

        {activeTab === 'smtp' ? (
          configQuery.isLoading ? (
            <Skeleton className="h-80 w-full" />
          ) : (
            <div className="grid gap-6 lg:grid-cols-3">
              <Card className="lg:col-span-2">
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <CardTitle>SMTP Provider Configuration</CardTitle>
                      <CardDescription>
                        Credentials are encrypted at rest with AES-256-GCM.
                      </CardDescription>
                    </div>
                    <Badge variant={isEnabled ? 'success' : 'secondary'}>
                      {isEnabled ? 'Provider Enabled' : 'Disabled'}
                    </Badge>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {(Object.keys(SMTP_PRESETS) as SmtpProviderKind[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => applyPreset(key)}
                        className={`rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                          provider === key
                            ? 'border-primary bg-primary/10 text-primary'
                            : 'border-border hover:bg-muted'
                        }`}
                      >
                        {SMTP_PRESETS[key].label}
                      </button>
                    ))}
                  </div>

                  <p className="rounded-md bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                    {SMTP_PRESETS[provider].note}
                  </p>

                  <label className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={isEnabled}
                      onChange={(e) => setIsEnabled(e.target.checked)}
                    />
                    <span className="font-medium">Enable outbound SMTP email dispatch</span>
                  </label>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1 sm:col-span-2">
                      <Label htmlFor="smtp-host">SMTP Host</Label>
                      <Input
                        id="smtp-host"
                        value={host}
                        onChange={(e) => setHost(e.target.value)}
                        placeholder="smtp.gmail.com"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="smtp-port">Port</Label>
                      <Input
                        id="smtp-port"
                        type="number"
                        value={port}
                        onChange={(e) => setPort(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="smtp-user">SMTP Username</Label>
                      <Input
                        id="smtp-user"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="user@domain.com"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="smtp-pass">Password / API Key</Label>
                      <Input
                        id="smtp-pass"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          config?.hasPassword ? 'Stored (leave blank to keep)' : 'Enter secret'
                        }
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="smtp-enc">Encryption</Label>
                      <select
                        id="smtp-enc"
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                        value={encryption}
                        onChange={(e) => setEncryption(e.target.value as SmtpEncryptionKind)}
                      >
                        <option value="TLS">TLS / STARTTLS (587)</option>
                        <option value="SSL">SSL (465)</option>
                        <option value="NONE">None (25 / Relay)</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div className="space-y-1">
                      <Label htmlFor="smtp-from-name">From Name</Label>
                      <Input
                        id="smtp-from-name"
                        value={fromName}
                        onChange={(e) => setFromName(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="smtp-from-email">From Email</Label>
                      <Input
                        id="smtp-from-email"
                        type="email"
                        value={fromEmail}
                        onChange={(e) => setFromEmail(e.target.value)}
                        placeholder="noreply@yourdomain.com"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="smtp-reply">Reply-To Email</Label>
                      <Input
                        id="smtp-reply"
                        type="email"
                        value={replyToEmail}
                        onChange={(e) => setReplyToEmail(e.target.value)}
                        placeholder="support@yourdomain.com"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <Button
                      type="button"
                      disabled={saveConfigMutation.isPending}
                      onClick={() => saveConfigMutation.mutate()}
                    >
                      {saveConfigMutation.isPending ? 'Saving...' : 'Save SMTP Settings'}
                    </Button>
                  </div>
                </CardContent>
              </Card>

              <div className="space-y-6">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Connection &amp; Verification Status</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {config?.lastTestSuccess === true ? (
                      <div className="flex items-center gap-2 font-medium text-emerald-600">
                        <ShieldCheck className="h-5 w-5" />
                        Verified &amp; Connected
                      </div>
                    ) : config?.lastTestSuccess === false ? (
                      <div className="space-y-1 text-destructive">
                        <div className="flex items-center gap-2 font-medium">
                          <ShieldAlert className="h-5 w-5" />
                          Verification Failed
                        </div>
                        {config.lastTestError ? (
                          <p className="text-xs">{config.lastTestError}</p>
                        ) : null}
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-muted-foreground">
                        <CheckCircle2 className="h-4 w-4" />
                        Not yet tested since last config change
                      </div>
                    )}
                    {config?.lastTestedAt ? (
                      <p className="text-xs text-muted-foreground">
                        Last test: {new Date(config.lastTestedAt).toLocaleString()}
                      </p>
                    ) : null}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Send Test Email</CardTitle>
                    <CardDescription>
                      Tests live SMTP handshake and actual email delivery.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-1">
                      <Label htmlFor="test-email-to">Recipient Email</Label>
                      <Input
                        id="test-email-to"
                        type="email"
                        value={testRecipient}
                        onChange={(e) => setTestRecipient(e.target.value)}
                        placeholder="you@example.com"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor="test-email-subj">Subject (optional)</Label>
                      <Input
                        id="test-email-subj"
                        value={testSubject}
                        onChange={(e) => setTestSubject(e.target.value)}
                        placeholder="SMTP Live Verification"
                      />
                    </div>
                    <Button
                      type="button"
                      className="w-full"
                      disabled={!testRecipient.trim() || testEmailMutation.isPending}
                      onClick={() => testEmailMutation.mutate()}
                    >
                      <Send className="h-4 w-4" />
                      {testEmailMutation.isPending ? 'Testing SMTP...' : 'Verify & Send Test Email'}
                    </Button>
                  </CardContent>
                </Card>
              </div>
            </div>
          )
        ) : activeTab === 'templates' ? (
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-1">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="text-base">Email Templates</CardTitle>
                  <Button size="sm" variant="outline" onClick={startNewTemplate}>
                    <Plus className="h-4 w-4" />
                    New
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="max-h-[560px] space-y-2 overflow-y-auto">
                {templatesQuery.isLoading ? (
                  <Skeleton className="h-56 w-full" />
                ) : (
                  (templatesQuery.data ?? []).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => selectTemplateForEdit(tpl)}
                      className={`flex w-full items-center justify-between rounded-md border p-2.5 text-left text-xs ${
                        selectedTemplate?.id === tpl.id
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'border-border hover:bg-muted/40'
                      }`}
                    >
                      <div>
                        <p className="font-semibold">{tpl.name}</p>
                        <p className="font-mono text-[11px] text-muted-foreground">{tpl.code}</p>
                      </div>
                      <Badge variant={tpl.isActive ? 'success' : 'secondary'}>
                        {tpl.isActive ? 'Active' : 'Off'}
                      </Badge>
                    </button>
                  ))
                )}
              </CardContent>
            </Card>

            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>
                  {creatingTemplate
                    ? 'Create Email Template'
                    : selectedTemplate
                      ? `Edit Template: ${selectedTemplate.name}`
                      : 'Select a template to edit'}
                </CardTitle>
                <CardDescription>
                  Click placeholders below to reference dynamic student/order fields.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex flex-wrap gap-1.5">
                  {PLACEHOLDERS.map((ph) => (
                    <code
                      key={ph}
                      className="rounded border bg-muted px-2 py-0.5 text-[11px] text-foreground"
                    >
                      {ph}
                    </code>
                  ))}
                </div>

                {selectedTemplate || creatingTemplate ? (
                  <>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <div className="space-y-1">
                        <Label htmlFor="tpl-code">Template Code</Label>
                        <Input
                          id="tpl-code"
                          value={tplCode}
                          disabled={!creatingTemplate}
                          onChange={(e) => setTplCode(e.target.value)}
                          placeholder="welcome_custom"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label htmlFor="tpl-name">Display Name</Label>
                        <Input
                          id="tpl-name"
                          value={tplName}
                          onChange={(e) => setTplName(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="tpl-subj">Subject</Label>
                      <Input
                        id="tpl-subj"
                        value={tplSubject}
                        onChange={(e) => setTplSubject(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="tpl-html">HTML Body</Label>
                      <textarea
                        id="tpl-html"
                        rows={6}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
                        value={tplHtmlBody}
                        onChange={(e) => setTplHtmlBody(e.target.value)}
                      />
                    </div>

                    <div className="space-y-1">
                      <Label htmlFor="tpl-text">Plain Text Body</Label>
                      <textarea
                        id="tpl-text"
                        rows={3}
                        className="w-full rounded-md border border-input bg-background px-3 py-2 font-mono text-xs"
                        value={tplTextBody}
                        onChange={(e) => setTplTextBody(e.target.value)}
                      />
                    </div>

                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={tplActive}
                        onChange={(e) => setTplActive(e.target.checked)}
                      />
                      <span>Template Active</span>
                    </label>

                    <div className="flex justify-end">
                      <Button
                        type="button"
                        disabled={saveTemplateMutation.isPending}
                        onClick={() => saveTemplateMutation.mutate()}
                      >
                        {saveTemplateMutation.isPending ? 'Saving...' : 'Save Email Template'}
                      </Button>
                    </div>
                  </>
                ) : (
                  <p className="py-12 text-center text-sm text-muted-foreground">
                    Choose a template from the left list or create a new one.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        ) : (
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <CardTitle>Outbound Email Queue &amp; Delivery Logs</CardTitle>
                  <CardDescription>
                    Monitor queued, delivered, and failed emails with one-click retry.
                  </CardDescription>
                </div>
                <div className="flex gap-2">
                  <Input
                    className="w-52"
                    value={logSearch}
                    onChange={(e) => {
                      setLogSearch(e.target.value);
                      setLogsPage(1);
                    }}
                    placeholder="Search email or subject..."
                  />
                  <select
                    className="h-10 rounded-md border border-input bg-background px-3 text-sm"
                    value={logStatusFilter}
                    onChange={(e) => {
                      setLogStatusFilter(e.target.value);
                      setLogsPage(1);
                    }}
                  >
                    <option value="">All Statuses</option>
                    <option value="QUEUED">QUEUED</option>
                    <option value="SENT">SENT</option>
                    <option value="FAILED">FAILED</option>
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {logsQuery.isLoading ? (
                <Skeleton className="h-64 w-full" />
              ) : (logsQuery.data?.data ?? []).length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No email logs found.
                </p>
              ) : (
                <div className="divide-y rounded-md border">
                  {(logsQuery.data?.data ?? []).map((log) => (
                    <div
                      key={log.id}
                      className="flex flex-wrap items-center justify-between gap-3 p-3.5 text-sm"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{log.toEmail}</span>
                          <Badge
                            variant={
                              log.status === 'SENT'
                                ? 'success'
                                : log.status === 'QUEUED'
                                  ? 'warning'
                                  : 'outline'
                            }
                            className={
                              log.status === 'FAILED'
                                ? 'border-destructive/50 text-destructive'
                                : undefined
                            }
                          >
                            {log.status}
                          </Badge>
                          {log.templateCode ? (
                            <Badge variant="secondary">{log.templateCode}</Badge>
                          ) : null}
                        </div>
                        <p className="text-xs text-muted-foreground">
                          {log.subject} | Attempts: {log.attempts} |{' '}
                          {new Date(log.createdAt).toLocaleString()}
                        </p>
                        {log.errorMessage ? (
                          <p className="text-xs text-destructive">{log.errorMessage}</p>
                        ) : null}
                      </div>
                      {log.status !== 'SENT' ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={retryLogMutation.isPending}
                          onClick={() => retryLogMutation.mutate(log.id)}
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                          Retry
                        </Button>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              {logsQuery.data?.meta && logsQuery.data.meta.totalPages > 1 ? (
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={logsPage <= 1}
                    onClick={() => setLogsPage((p) => p - 1)}
                  >
                    Prev
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={logsPage >= logsQuery.data.meta.totalPages}
                    onClick={() => setLogsPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              ) : null}
            </CardContent>
          </Card>
        )}
      </div>
    </AdminShell>
  );
}
