'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { StudentShell } from '@/components/layout/StudentShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { communicationsService } from '@/services/communications.service';

export default function StudentNotificationsPage() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const query = useQuery({
    queryKey: ['student', 'notifications', page, unreadOnly],
    queryFn: () => communicationsService.listMyNotifications(page, 20, unreadOnly),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) => communicationsService.markNotificationRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student', 'notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'header-count'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => communicationsService.markAllNotificationsRead(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['student', 'notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['notifications', 'header-count'] });
    },
  });

  const items = query.data?.data.items ?? [];
  const unreadCount = query.data?.data.unreadCount ?? 0;
  const meta = query.data?.meta;

  return (
    <StudentShell>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">Notifications</h1>
            <p className="text-sm text-muted-foreground">
              Course updates, payment receipts, exam results, and announcements.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant={unreadOnly ? 'default' : 'outline'}
              onClick={() => {
                setUnreadOnly((u) => !u);
                setPage(1);
              }}
            >
              {unreadOnly ? 'Showing Unread' : `Unread (${unreadCount})`}
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={unreadCount === 0 || markAllMutation.isPending}
              onClick={() => markAllMutation.mutate()}
            >
              <CheckCheck className="h-4 w-4" />
              Mark All Read
            </Button>
          </div>
        </div>

        {query.isLoading ? (
          <Skeleton className="h-64 w-full" />
        ) : query.isError ? (
          <Alert variant="destructive">Failed to load notifications.</Alert>
        ) : items.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
              <Bell className="h-10 w-10 text-muted-foreground" />
              <p className="font-medium">No notifications to display</p>
              <p className="text-sm text-muted-foreground">
                You are all caught up on enrollments, exams, and announcements.
              </p>
            </CardContent>
          </Card>
        ) : (
          <div className="space-y-3">
            {items.map((item) => (
              <Card
                key={item.id}
                className={item.isRead ? 'opacity-85' : 'border-primary/40 bg-primary/5'}
              >
                <CardContent className="flex flex-wrap items-start justify-between gap-3 p-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{item.title}</span>
                      <Badge variant={item.isRead ? 'secondary' : 'success'}>
                        {item.isRead ? 'Read' : 'New'}
                      </Badge>
                      <Badge variant="outline">{item.type}</Badge>
                    </div>
                    <p className="text-sm text-muted-foreground">{item.message}</p>
                    <p className="text-xs text-muted-foreground">
                      {new Date(item.createdAt).toLocaleString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {item.linkUrl ? (
                      <Button asChild size="sm" variant="outline">
                        <Link href={item.linkUrl}>Open</Link>
                      </Button>
                    ) : null}
                    {!item.isRead ? (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={markReadMutation.isPending}
                        onClick={() => markReadMutation.mutate(item.id)}
                      >
                        Mark Read
                      </Button>
                    ) : null}
                  </div>
                </CardContent>
              </Card>
            ))}

            {meta && meta.totalPages > 1 ? (
              <div className="flex justify-end gap-2">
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
                  disabled={page >= meta.totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </StudentShell>
  );
}
