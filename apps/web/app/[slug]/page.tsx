import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { PublicPageSummary, PublicSiteConfig } from '@lms/shared';
import { isSameDomainApi } from '@/lib/apiClient';
import { ensureEmbeddedApiRunning } from '@/lib/embeddedApi';
import { fetchPublicPageBySlug, fetchPublicSiteConfig } from '@/services/publicSite.service';
import { PublicShell } from '@/components/layout/PublicShell';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

export const dynamic = 'force-dynamic';

async function loadPageData(slug: string): Promise<{
  config: PublicSiteConfig | null;
  page: PublicPageSummary | null;
}> {
  if (isSameDomainApi()) {
    await ensureEmbeddedApiRunning();
  }
  const [configResult, pageResult] = await Promise.allSettled([
    fetchPublicSiteConfig(),
    fetchPublicPageBySlug(slug),
  ]);

  return {
    config: configResult.status === 'fulfilled' ? configResult.value : null,
    page: pageResult.status === 'fulfilled' ? pageResult.value : null,
  };
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const { config, page } = await loadPageData(slug);

  if (!page) {
    return { title: 'Page Not Found' };
  }

  return {
    title: page.seoTitle || `${page.title} | ${config?.general.siteName ?? 'LMS Platform'}`,
    description: page.metaDescription || config?.seo.defaultMetaDescription || undefined,
    keywords: page.metaKeywords || undefined,
    alternates: page.canonicalUrl ? { canonical: page.canonicalUrl } : undefined,
    openGraph: {
      title: page.ogTitle || page.seoTitle || page.title,
      description: page.ogDescription || page.metaDescription || undefined,
      images: page.ogImage ? [page.ogImage] : undefined,
    },
    robots: {
      index: page.robotsIndex,
      follow: page.robotsFollow,
    },
  };
}

export default async function DynamicCmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const { config, page } = await loadPageData(slug);

  if (!page) {
    notFound();
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebPage',
    name: page.seoTitle || page.title,
    description: page.metaDescription || config?.seo.defaultMetaDescription || '',
  };

  return (
    <PublicShell config={config}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      {page.customCss ? (
        <style dangerouslySetInnerHTML={{ __html: page.customCss }} />
      ) : null}

      {page.sections.length > 0 ? (
        <PageBlockRenderer sections={page.sections} />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{page.title}</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            This page has been published. Add content blocks via Super Admin → Pages &amp; Builder.
          </CardContent>
        </Card>
      )}
    </PublicShell>
  );
}
