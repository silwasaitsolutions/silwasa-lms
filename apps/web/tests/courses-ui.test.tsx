import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CourseListItem } from '@lms/shared';
import { CourseCard } from '@/components/courses/CourseCard';

const baseCourse: CourseListItem = {
  id: 'c1',
  title: 'Complete Mathematics',
  slug: 'complete-mathematics',
  shortDescription: 'Algebra, Calculus, and Geometry',
  thumbnailUrl: null,
  featuredImageUrl: null,
  language: 'English',
  difficulty: 'INTERMEDIATE',
  durationText: '20 Hours',
  pricingType: 'FREE',
  regularPrice: 0,
  salePrice: null,
  discountPercentage: null,
  currency: 'INR',
  status: 'PUBLISHED',
  category: { id: 'cat1', name: 'Mathematics', slug: 'mathematics' },
  subcategory: null,
  instructor: { id: 'inst1', fullName: 'Dr. Verma', headline: 'Professor' },
  moduleCount: 4,
  lessonCount: 16,
  enrollmentCount: 25,
  publishedAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};

describe('Phase 4 CourseCard', () => {
  it('renders free and paid course pricing badges and details cleanly', () => {
    const { rerender } = render(<CourseCard course={baseCourse} />);
    expect(screen.getByText('Complete Mathematics')).toBeInTheDocument();
    expect(screen.getByText('FREE')).toBeInTheDocument();
    expect(screen.getByText('16 lessons')).toBeInTheDocument();

    rerender(
      <CourseCard
        course={{
          ...baseCourse,
          pricingType: 'PAID',
          regularPrice: 1499,
          salePrice: 999,
        }}
      />,
    );
    expect(screen.getByText('INR 999')).toBeInTheDocument();
  });
});
