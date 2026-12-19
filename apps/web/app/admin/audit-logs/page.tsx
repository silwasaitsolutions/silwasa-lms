'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { History } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { phase9Service } from '@/services/phase9.service';

export default function AdminAuditLogsPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');

  const logsQuery = useQuery({
    queryKey: ['admin', 'audit-logs', page, search, action, entityType],
    queryFn: () =>
      phase9Service.listAuditLogs({
        page,
        limit: 20,
        search,
        action,
        entityType,
      }),
  });

  const logs = logsQuery.data?.data ?? [];
  const meta = logsQuery.data?.meta;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Security &amp; Audit Logs</h1>
          <p className="text-sm text-muted-foreground">
            Immutable trail of authentication, RBAC, CMS, payment, email, and exam operations.
          </p>
        </div>

        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <History className="h-4 w-4 text-primary" />
                  Audit Event Stream
                </CardTitle>
                <CardDescription>Filter by actor, action key, or entity type.</CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Input
                  className="w-48"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search user, entity ID..."
                />
                <Input
                  className="w-40"
                  value={action}
                  onChange={(e) => {
                    setAction(e.target.value.toUpperCase());
                    setPage(1);
                  }}
                  placeholder="Action (e.g. LOGIN)"
                />
                <Input
                  className="w-40"
                  value={entityType}
                  onChange={(e) => {
                    setEntityType(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Entity (Course, Order)"
                />
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {logsQuery.isLoading ? (
              <Skeleton className="h-64 w-full" />
            ) : logsQuery.isError ? (
              <Alert variant="destructive">Failed to load audit logs.</Alert>
            ) : logs.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No audit entries match your filters.
              </p>
            ) : (
              <div className="divide-y rounded-md border">
                {logs.map((entry) => (
                  <div key={entry.id} className="space-y-1.5 p-3.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="outline">{entry.action}</Badge>
                        <Badge variant="secondary">
                          {entry.entityType}
                          {entry.entityId ? `:${entry.entityId}` : ''}
                        </Badge>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {new Date(entry.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Actor: {entry.actorName ?? 'System'} ({entry.actorEmail ?? 'anonymous'}) | IP:{' '}
                      {entry.ipAddress ?? '—'}
                    </p>
                    {entry.metadata ? (
                      <pre className="overflow-x-auto rounded bg-muted/60 p-2 font-mono text-[11px] text-muted-foreground">
                        {JSON.stringify(entry.metadata)}
                      </pre>
                    ) : null}
                  </div>
                ))}
              </div>
            )}

            {meta && meta.totalPages > 1 ? (
              <div className="flex justify-end gap-2 pt-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  Previous
                </Button>
                <span className="self-center text-xs text-muted-foreground">
                  Page {meta.page} of {meta.totalPages}
                </span>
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
    </AdminShell>
  );
}
