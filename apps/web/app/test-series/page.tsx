'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ClipboardCheck, Search } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchPublicTestSeries } from '@/services/exams.service';

export default function PublicTestSeriesPage() {
  const [search, setSearch] = useState('');
  const [pricingType, setPricingType] = useState('');

  const seriesQuery = useQuery({
    queryKey: ['public', 'test-series', search, pricingType],
    queryFn: () =>
      fetchPublicTestSeries({
        search: search || undefined,
        pricingType: pricingType || undefined,
      }),
  });

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="font-semibold text-foreground">
            ← Back to Website
          </Link>
          <div className="flex gap-2">
            <Button asChild variant="outline" size="sm">
              <Link href="/student/exams">My Exams</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/login">Sign In</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Online Test Series</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Timed mock examinations, practice papers, instant analytics, and leaderboards.
          </p>
        </div>

        <Card>
          <CardHeader>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="relative sm:col-span-2">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search test series..."
                  className="pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter pricing"
                value={pricingType}
                onChange={(e) => setPricingType(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Free &amp; Paid</option>
                <option value="FREE">Free Only</option>
                <option value="PAID">Paid Only</option>
              </select>
            </div>
          </CardHeader>
          <CardContent>
            {seriesQuery.isLoading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                <Skeleton className="h-56 w-full" />
                <Skeleton className="h-56 w-full" />
              </div>
            ) : seriesQuery.data && seriesQuery.data.testSeries.length > 0 ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {seriesQuery.data.testSeries.map((ts) => (
                  <Card key={ts.id} className="flex flex-col justify-between">
                    <CardHeader>
                      <div className="mb-2 flex items-center justify-between gap-2">
                        <Badge variant={ts.pricingType === 'FREE' ? 'success' : 'outline'}>
                          {ts.pricingType === 'FREE'
                            ? 'FREE'
                            : `${ts.currency} ${(ts.salePrice ?? ts.regularPrice).toFixed(0)}`}
                        </Badge>
                        {ts.examType ? <Badge variant="secondary">{ts.examType}</Badge> : null}
                      </div>
                      <CardTitle className="text-lg">{ts.title}</CardTitle>
                      <CardDescription>
                        <span className="inline-flex items-center gap-1">
                          <ClipboardCheck className="h-3.5 w-3.5" />
                          {ts.totalTests} Test(s) · {ts.language}
                        </span>
                      </CardDescription>
                    </CardHeader>
                    <CardContent>
                      <Button asChild className="w-full" size="sm">
                        <Link href={`/test-series/${ts.slug}`}>View Test Series</Link>
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No published test series available yet.
              </p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
