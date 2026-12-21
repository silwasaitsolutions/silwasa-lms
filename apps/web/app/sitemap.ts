import type { MetadataRoute } from 'next';
import { isSameDomainApi } from '@/lib/apiClient';
import { ensureInProcessApi } from '@/lib/inProcessApi';
import { fetchPublicSitemapUrls } from '@/services/publicSite.service';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

  try {
    if (isSameDomainApi()) {
      await ensureInProcessApi();
    }
    const entries = await fetchPublicSitemapUrls();
    return entries.map((entry) => ({
      url: entry.isHomepage ? baseUrl : `${baseUrl}/${entry.slug}`,
      lastModified: new Date(entry.updatedAt),
      changeFrequency: entry.isHomepage ? 'daily' : 'weekly',
      priority: entry.isHomepage ? 1 : 0.8,
    }));
  } catch {
    return [
      {
        url: baseUrl,
        lastModified: new Date(),
        changeFrequency: 'daily',
        priority: 1,
      },
    ];
  }
}
