import type { Metadata } from 'next';
import Link from 'next/link';
import type { PublicSiteConfig } from '@lms/shared';
import { AlertTriangle } from 'lucide-react';
import { isSameDomainApi } from '@/lib/apiClient';
import { ensureEmbeddedApiRunning } from '@/lib/embeddedApi';
import { fetchPublicSiteConfig } from '@/services/publicSite.service';
import { PublicShell } from '@/components/layout/PublicShell';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';

export const dynamic = 'force-dynamic';

async function loadPublicConfig(): Promise<{
  config: PublicSiteConfig | null;
  errorMessage: string | null;
}> {
  try {
    if (isSameDomainApi()) {
      const apiStatus = await ensureEmbeddedApiRunning();
      if (!apiStatus.ok) {
        return {
          config: null,
          errorMessage: apiStatus.reason || 'Embedded Express API is unavailable.',
        };
      }
    }
    const config = await fetchPublicSiteConfig();
    return { config, errorMessage: null };
  } catch (error) {
    return {
      config: null,
      errorMessage:
        error instanceof Error ? error.message : 'Unable to load site configuration from API.',
    };
  }
}

export async function generateMetadata(): Promise<Metadata> {
  const { config } = await loadPublicConfig();
  const homepage = config?.homepage;
  return {
    title: homepage?.seoTitle ?? config?.seo.defaultMetaTitle ?? 'LMS Platform',
    description:
      homepage?.metaDescription ??
      config?.seo.defaultMetaDescription ??
      'Database-driven Learning Management System and Online Examination Platform.',
  };
}

export default async function HomePage() {
  const { config, errorMessage } = await loadPublicConfig();

  return (
    <PublicShell config={config}>
      {config?.homepage ? (
        <PageBlockRenderer sections={config.homepage.sections} />
      ) : (
        <Card className="mx-auto max-w-2xl">
          <CardHeader>
            <div className="flex items-center gap-2 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
              <CardTitle>Public Website Configuration Pending</CardTitle>
            </div>
            <CardDescription>
              Homepage content is served dynamically from MySQL via the Express REST API.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm text-muted-foreground">
            {errorMessage ? (
              <p className="rounded-md bg-muted p-3 font-mono text-xs text-foreground">
                API status: {errorMessage}
              </p>
            ) : (
              <p>No published homepage has been configured in the database yet.</p>
            )}
            <div className="flex flex-wrap gap-3">
              <Button asChild>
                <Link href="/admin">Open Super Admin Console</Link>
              </Button>
              <Button asChild variant="outline">
                <Link href="/student/dashboard">Open Student Portal</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </PublicShell>
  );
}
