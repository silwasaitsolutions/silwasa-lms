'use client';

import { useQuery } from '@tanstack/react-query';
import { RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { fetchApiHealth } from '@/services/publicSite.service';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

export function SystemHealthPanel() {
  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['api-health'],
    queryFn: fetchApiHealth,
  });

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle>Backend & Database Connectivity</CardTitle>
          <CardDescription>Live verification via GET /api/v1/health</CardDescription>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void refetch()}
          disabled={isFetching}
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-5 w-40" />
            <Skeleton className="h-4 w-64" />
          </div>
        ) : isError ? (
          <div className="flex items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-medium">API server unreachable</p>
              <p className="text-xs opacity-90">
                {error instanceof Error ? error.message : 'Unable to reach backend health endpoint.'}
              </p>
            </div>
          </div>
        ) : data ? (
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <p className="text-xs text-muted-foreground">API Status</p>
              <div className="mt-1 flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                <Badge variant={data.status === 'ok' ? 'success' : 'warning'}>
                  {data.status.toUpperCase()}
                </Badge>
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Database</p>
              <p className="mt-1 text-sm font-medium">
                {data.database.connected
                  ? `Connected (${data.database.latencyMs ?? 0} ms)`
                  : 'Disconnected'}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Service Version</p>
              <p className="mt-1 text-sm font-medium">
                {data.service} v{data.version}
              </p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Uptime</p>
              <p className="mt-1 text-sm font-medium">{data.uptimeSeconds}s</p>
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}
