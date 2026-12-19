'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { CourseCard } from '@/components/courses/CourseCard';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchPublicCategories, fetchPublicCourses } from '@/services/courses.service';

export default function PublicCoursesCatalogPage() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [categorySlug, setCategorySlug] = useState('');
  const [pricingType, setPricingType] = useState('');
  const [difficulty, setDifficulty] = useState('');

  const categoriesQuery = useQuery({
    queryKey: ['public', 'categories', 'COURSE'],
    queryFn: () => fetchPublicCategories('COURSE'),
  });

  const coursesQuery = useQuery({
    queryKey: ['public', 'courses', page, search, categorySlug, pricingType, difficulty],
    queryFn: () =>
      fetchPublicCourses({
        page,
        limit: 12,
        search: search || undefined,
        categorySlug: categorySlug || undefined,
        pricingType: pricingType || undefined,
        difficulty: difficulty || undefined,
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
              <Link href="/student/courses">My Courses</Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/login">Sign In</Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">All Courses</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Browse published courses, inspect curriculum previews, and enroll online.
          </p>
        </div>

        <Card>
          <CardHeader>
            <div className="grid gap-3 md:grid-cols-4">
              <div className="relative">
                <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search courses..."
                  className="pl-9"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
              </div>
              <select
                aria-label="Filter by category"
                value={categorySlug}
                onChange={(e) => {
                  setCategorySlug(e.target.value);
                  setPage(1);
                }}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">All Categories</option>
                {categoriesQuery.data?.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter by pricing"
                value={pricingType}
                onChange={(e) => {
                  setPricingType(e.target.value);
                  setPage(1);
                }}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">Free &amp; Paid</option>
                <option value="FREE">Free Only</option>
                <option value="PAID">Paid Only</option>
              </select>
              <select
                aria-label="Filter by difficulty"
                value={difficulty}
                onChange={(e) => {
                  setDifficulty(e.target.value);
                  setPage(1);
                }}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="">All Levels</option>
                <option value="BEGINNER">Beginner</option>
                <option value="INTERMEDIATE">Intermediate</option>
                <option value="ADVANCED">Advanced</option>
              </select>
            </div>
          </CardHeader>
          <CardContent>
            {coursesQuery.isLoading ? (
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                <Skeleton className="h-80 w-full" />
                <Skeleton className="h-80 w-full" />
                <Skeleton className="h-80 w-full" />
              </div>
            ) : coursesQuery.data && coursesQuery.data.courses.length > 0 ? (
              <div className="space-y-6">
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {coursesQuery.data.courses.map((course) => (
                    <CourseCard key={course.id} course={course} />
                  ))}
                </div>
                <div className="flex items-center justify-between border-t pt-4 text-sm text-muted-foreground">
                  <span>
                    Page {coursesQuery.data.meta.page} of {coursesQuery.data.meta.totalPages}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={page >= coursesQuery.data.meta.totalPages}
                      onClick={() => setPage((p) => p + 1)}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              </div>
            ) : (
              <p className="py-10 text-center text-sm text-muted-foreground">
                No published courses match your filters.
              </p>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
