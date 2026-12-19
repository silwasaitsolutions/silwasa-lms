'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Send, Trash2 } from 'lucide-react';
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

export default function AdminNotificationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Announcement composer
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState<'ANNOUNCEMENT' | 'INFO' | 'SUCCESS' | 'WARNING'>(
    'ANNOUNCEMENT',
  );
  const [targetAudience, setTargetAudience] = useState<'ALL_STUDENTS' | 'SINGLE_USER'>(
    'ALL_STUDENTS',
  );
  const [userId, setUserId] = useState('');
  const [linkUrl, setLinkUrl] = useState('');

  const listQuery = useQuery({
    queryKey: ['admin', 'notifications', page, search],
    queryFn: () => communicationsService.listAdminNotifications(page, 15, search),
  });

  const sendMutation = useMutation({
    mutationFn: () =>
      communicationsService.sendAnnouncement({
        title: title.trim(),
        message: message.trim(),
        type,
        targetAudience,
        userId: targetAudience === 'SINGLE_USER' ? userId.trim() : undefined,
        linkUrl: linkUrl.trim() || null,
      }),
    onSuccess: (res) => {
      setFeedback({
        type: 'success',
        text: `Announcement delivered to ${res.recipientsCount} student(s).`,
      });
      setTitle('');
      setMessage('');
      setLinkUrl('');
      setUserId('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to send notification.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => communicationsService.deleteAdminNotification(id),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Notification record deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'notifications'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Delete failed.',
      });
    },
  });

  const items = listQuery.data?.data ?? [];
  const meta = listQuery.data?.meta;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Notifications &amp; Student Announcements</h1>
          <p className="text-sm text-muted-foreground">
            Broadcast platform announcements or inspect database-backed student alerts.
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
                <Bell className="h-4 w-4 text-primary" />
                Send Announcement
              </CardTitle>
              <CardDescription>Delivers in-app notifications directly to students.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="space-y-1">
                <Label htmlFor="n-title">Title</Label>
                <Input
                  id="n-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Mock Test Schedule Update"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="n-msg">Message</Label>
                <textarea
                  id="n-msg"
                  rows={4}
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Enter announcement message..."
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="n-type">Type</Label>
                  <select
                    id="n-type"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={type}
                    onChange={(e) =>
                      setType(
                        e.target.value as 'ANNOUNCEMENT' | 'INFO' | 'SUCCESS' | 'WARNING',
                      )
                    }
                  >
                    <option value="ANNOUNCEMENT">Announcement</option>
                    <option value="INFO">Info</option>
                    <option value="SUCCESS">Success</option>
                    <option value="WARNING">Warning</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="n-aud">Audience</Label>
                  <select
                    id="n-aud"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={targetAudience}
                    onChange={(e) =>
                      setTargetAudience(e.target.value as 'ALL_STUDENTS' | 'SINGLE_USER')
                    }
                  >
                    <option value="ALL_STUDENTS">All Active Students</option>
                    <option value="SINGLE_USER">Specific User ID</option>
                  </select>
                </div>
              </div>

              {targetAudience === 'SINGLE_USER' ? (
                <div className="space-y-1">
                  <Label htmlFor="n-uid">Student User ID</Label>
                  <Input
                    id="n-uid"
                    value={userId}
                    onChange={(e) => setUserId(e.target.value)}
                    placeholder="cuid..."
                  />
                </div>
              ) : null}

              <div className="space-y-1">
                <Label htmlFor="n-link">Action URL (optional)</Label>
                <Input
                  id="n-link"
                  value={linkUrl}
                  onChange={(e) => setLinkUrl(e.target.value)}
                  placeholder="/student/exams"
                />
              </div>

              <Button
                type="button"
                className="w-full"
                disabled={!title.trim() || !message.trim() || sendMutation.isPending}
                onClick={() => sendMutation.mutate()}
              >
                <Send className="h-4 w-4" />
                {sendMutation.isPending ? 'Sending...' : 'Send Notification'}
              </Button>
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>Notification History</CardTitle>
                <Input
                  className="max-w-xs"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search title or message..."
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {listQuery.isLoading ? (
                <Skeleton className="h-56 w-full" />
              ) : items.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">
                  No notifications recorded.
                </p>
              ) : (
                <div className="divide-y rounded-md border">
                  {items.map((item) => (
                    <div
                      key={item.id}
                      className="flex flex-wrap items-start justify-between gap-3 p-3.5 text-sm"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-semibold">{item.title}</span>
                          <Badge variant="outline">{item.type}</Badge>
                          <Badge variant={item.isRead ? 'secondary' : 'success'}>
                            {item.isRead ? 'Read' : 'Unread'}
                          </Badge>
                        </div>
                        <p className="text-xs text-muted-foreground">{item.message}</p>
                        <p className="text-[11px] text-muted-foreground">
                          Recipient: {item.recipientName ?? item.userId ?? 'Broadcast'} (
                          {item.recipientEmail ?? '—'}) |{' '}
                          {new Date(item.createdAt).toLocaleString()}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => deleteMutation.mutate(item.id)}
                      >
                        <Trash2 className="h-4 w-4 text-destructive" />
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
      </div>
    </AdminShell>
  );
}
