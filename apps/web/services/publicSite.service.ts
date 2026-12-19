import type { HealthStatus, PublicPageSummary, PublicSiteConfig } from '@lms/shared';
import { apiRequest } from '@/lib/apiClient';

export async function fetchPublicSiteConfig(): Promise<PublicSiteConfig> {
  return apiRequest<PublicSiteConfig>('/public/site-config');
}

export async function fetchPublicPageBySlug(slug: string): Promise<PublicPageSummary> {
  return apiRequest<PublicPageSummary>(`/public/pages/${encodeURIComponent(slug)}`);
}

export async function fetchPublicSitemapUrls(): Promise<
  Array<{ slug: string; isHomepage: boolean; updatedAt: string }>
> {
  return apiRequest<Array<{ slug: string; isHomepage: boolean; updatedAt: string }>>(
    '/public/sitemap-urls',
  );
}

export async function submitContactForm(input: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): Promise<{ submitted: boolean }> {
  return apiRequest<{ submitted: boolean }>('/public/contact', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchApiHealth(): Promise<HealthStatus> {
  return apiRequest<HealthStatus>('/health');
}
