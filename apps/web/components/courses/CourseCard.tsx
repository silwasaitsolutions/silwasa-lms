import Link from 'next/link';
import type { CourseListItem } from '@lms/shared';
import { BookOpen, Clock, Layers } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export function CourseCard({ course }: { course: CourseListItem }) {
  const effectivePrice = course.salePrice ?? course.regularPrice;

  return (
    <Card className="flex h-full flex-col overflow-hidden transition hover:shadow-md">
      <div className="flex h-44 items-center justify-center bg-muted/40">
        {course.thumbnailUrl || course.featuredImageUrl ? (
          <img
            src={course.thumbnailUrl || course.featuredImageUrl || ''}
            alt={course.title}
            className="h-full w-full object-cover"
          />
        ) : (
          <BookOpen className="h-12 w-12 text-primary/40" />
        )}
      </div>

      <CardHeader className="flex-1 pb-3">
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          {course.category ? <Badge variant="secondary">{course.category.name}</Badge> : null}
          <Badge variant={course.pricingType === 'FREE' ? 'success' : 'outline'}>
            {course.pricingType === 'FREE'
              ? 'FREE'
              : `${course.currency} ${effectivePrice.toFixed(0)}`}
          </Badge>
        </div>
        <CardTitle className="line-clamp-2 text-lg">
          <Link href={`/courses/${course.slug}`} className="hover:text-primary">
            {course.title}
          </Link>
        </CardTitle>
        {course.shortDescription ? (
          <CardDescription className="line-clamp-2">{course.shortDescription}</CardDescription>
        ) : null}
      </CardHeader>

      <CardContent className="space-y-3 pt-0 text-xs text-muted-foreground">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Layers className="h-3.5 w-3.5" />
            {course.lessonCount} lessons
          </span>
          {course.durationText ? (
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" />
              {course.durationText}
            </span>
          ) : null}
        </div>
        {course.instructor ? <p>By {course.instructor.fullName}</p> : null}
        <Button asChild className="w-full" size="sm">
          <Link href={`/courses/${course.slug}`}>View Course</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
