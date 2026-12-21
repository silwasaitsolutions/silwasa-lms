import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { CourseDetail, PublicSiteConfig } from '@lms/shared';
import { isSameDomainApi } from '@/lib/apiClient';
import { ensureInProcessApi } from '@/lib/inProcessApi';
import { fetchPublicCourseBySlug } from '@/services/courses.service';
import { fetchPublicSiteConfig } from '@/services/publicSite.service';
import { PublicShell } from '@/components/layout/PublicShell';
import { CourseDetailClient } from '@/components/courses/CourseDetailClient';

export const dynamic = 'force-dynamic';

async function loadCourse(slug: string): Promise<{
  config: PublicSiteConfig | null;
  course: CourseDetail | null;
}> {
  if (isSameDomainApi()) {
    await ensureInProcessApi();
  }
  const [configResult, courseResult] = await Promise.allSettled([
    fetchPublicSiteConfig(),
    fetchPublicCourseBySlug(slug),
  ]);
  return {
    config: configResult.status === 'fulfilled' ? configResult.value : null,
    course: courseResult.status === 'fulfilled' ? courseResult.value : null,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { course } = await loadCourse(slug);
  if (!course) return { title: 'Course Not Found' };

  return {
    title: course.seoTitle || course.title,
    description: course.metaDescription || course.shortDescription || undefined,
    keywords: course.metaKeywords || undefined,
  };
}

export default async function PublicCourseDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { config, course } = await loadCourse(slug);
  if (!course) notFound();

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Course',
    name: course.title,
    description: course.shortDescription || '',
  };

  return (
    <PublicShell config={config}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <CourseDetailClient course={course} />
    </PublicShell>
  );
}
