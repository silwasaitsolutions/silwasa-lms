import type {
  AdminDashboardOverview,
  AdminPageDetail,
  AdminPageSummary,
  MediaItemSummary,
  MediaTypeKind,
  MenuItemInput,
  PageSectionBlock,
  PaginationMeta,
  PublicMenu,
  PublishStatusType,
  SiteSettingRecord,
} from '@lms/shared';
import { apiRequest, apiRequestWithMeta } from '@/lib/apiClient';

export async function fetchAdminDashboardOverview(): Promise<AdminDashboardOverview> {
  return apiRequest<AdminDashboardOverview>('/admin/dashboard/overview');
}

export async function fetchAdminPages(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
}): Promise<{ pages: AdminPageSummary[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.search) qs.set('search', params.search);
  if (params.status) qs.set('status', params.status);

  const res = await apiRequestWithMeta<AdminPageSummary[]>(`/admin/pages?${qs.toString()}`);
  return {
    pages: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
  };
}

export async function fetchAdminPageById(id: string): Promise<AdminPageDetail> {
  return apiRequest<AdminPageDetail>(`/admin/pages/${id}`);
}

export async function createAdminPage(input: {
  title: string;
  slug: string;
  status?: PublishStatusType;
  sections?: PageSectionBlock[];
}): Promise<AdminPageDetail> {
  return apiRequest<AdminPageDetail>('/admin/pages', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateAdminPage(
  id: string,
  input: Partial<{
    title: string;
    slug: string;
    status: PublishStatusType;
    scheduledAt: string | null;
    seoTitle: string | null;
    metaDescription: string | null;
    metaKeywords: string | null;
    canonicalUrl: string | null;
    ogTitle: string | null;
    ogDescription: string | null;
    ogImage: string | null;
    robotsIndex: boolean;
    robotsFollow: boolean;
    customCss: string | null;
    sections: PageSectionBlock[];
  }>,
): Promise<AdminPageDetail> {
  return apiRequest<AdminPageDetail>(`/admin/pages/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function duplicateAdminPage(id: string): Promise<AdminPageDetail> {
  return apiRequest<AdminPageDetail>(`/admin/pages/${id}/duplicate`, { method: 'POST' });
}

export async function setHomepage(id: string): Promise<AdminPageDetail> {
  return apiRequest<AdminPageDetail>(`/admin/pages/${id}/set-homepage`, { method: 'POST' });
}

export async function deleteAdminPage(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/pages/${id}`, { method: 'DELETE' });
}

export async function fetchAdminMenus(): Promise<PublicMenu[]> {
  return apiRequest<PublicMenu[]>('/admin/menus');
}

export async function createAdminMenu(input: {
  name: string;
  slug: string;
  location: 'HEADER' | 'FOOTER' | 'SIDEBAR';
  isActive?: boolean;
  items?: MenuItemInput[];
}): Promise<PublicMenu> {
  return apiRequest<PublicMenu>('/admin/menus', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateAdminMenu(
  id: string,
  input: Partial<{
    name: string;
    slug: string;
    location: 'HEADER' | 'FOOTER' | 'SIDEBAR';
    isActive: boolean;
    items: MenuItemInput[];
  }>,
): Promise<PublicMenu> {
  return apiRequest<PublicMenu>(`/admin/menus/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteAdminMenu(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/menus/${id}`, { method: 'DELETE' });
}

export async function fetchAdminMedia(params: {
  page?: number;
  limit?: number;
  search?: string;
  mediaType?: MediaTypeKind | '';
}): Promise<{ items: MediaItemSummary[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.search) qs.set('search', params.search);
  if (params.mediaType) qs.set('mediaType', params.mediaType);

  const res = await apiRequestWithMeta<MediaItemSummary[]>(`/admin/media?${qs.toString()}`);
  return {
    items: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
  };
}

export async function uploadMediaFile(file: File, altText?: string): Promise<MediaItemSummary> {
  const formData = new FormData();
  formData.append('file', file);
  if (altText) formData.append('altText', altText);
  return apiRequest<MediaItemSummary>('/admin/media/upload', {
    method: 'POST',
    body: formData,
  });
}

export async function addExternalVideoMedia(input: {
  title: string;
  url: string;
  altText?: string;
}): Promise<MediaItemSummary> {
  return apiRequest<MediaItemSummary>('/admin/media/external-video', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateMediaItem(
  id: string,
  input: { originalName?: string; altText?: string | null },
): Promise<MediaItemSummary> {
  return apiRequest<MediaItemSummary>(`/admin/media/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function replaceMediaFile(id: string, file: File): Promise<MediaItemSummary> {
  const formData = new FormData();
  formData.append('file', file);
  return apiRequest<MediaItemSummary>(`/admin/media/${id}/replace`, {
    method: 'POST',
    body: formData,
  });
}

export async function deleteMediaItem(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/media/${id}`, { method: 'DELETE' });
}

export async function fetchAdminSettings(): Promise<SiteSettingRecord[]> {
  return apiRequest<SiteSettingRecord[]>('/admin/settings');
}

export async function saveAdminSettings(
  settings: Array<{
    key: string;
    group: 'general' | 'appearance' | 'seo' | 'system' | 'integrations';
    value: unknown;
    isPublic: boolean;
  }>,
): Promise<SiteSettingRecord[]> {
  return apiRequest<SiteSettingRecord[]>('/admin/settings', {
    method: 'PUT',
    body: JSON.stringify({ settings }),
  });
}
