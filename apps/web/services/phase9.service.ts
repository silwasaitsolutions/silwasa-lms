import type {
  AdminAnalyticsReport,
  AdminAssignmentSubmissionItem,
  AdminAssignmentSummary,
  AdminCertificateTemplateItem,
  AdminIssuedCertificateItem,
  AuditLogEntry,
  ReportDatasetType,
  ReportExportFormat,
} from '@lms/shared';
import { apiRequest, apiRequestWithMeta } from '@/lib/apiClient';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export const phase9Service = {
  getAnalyticsReport: (startDate?: string, endDate?: string) => {
    const qs = new URLSearchParams();
    if (startDate) qs.set('startDate', startDate);
    if (endDate) qs.set('endDate', endDate);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiRequest<AdminAnalyticsReport>(`/admin/reports${suffix}`);
  },

  downloadReportFile: async (params: {
    type: ReportDatasetType;
    format: ReportExportFormat;
    startDate?: string;
    endDate?: string;
  }): Promise<void> => {
    const qs = new URLSearchParams({
      type: params.type,
      format: params.format,
    });
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);

    const res = await fetch(`${API_BASE_URL}/admin/reports/export?${qs.toString()}`, {
      method: 'GET',
      credentials: 'include',
    });
    if (!res.ok) {
      throw new Error(`Export failed (${res.status})`);
    }
    const blob = await res.blob();
    const url = window.URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `report-${params.type}-${new Date().toISOString().slice(0, 10)}.${params.format}`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.URL.revokeObjectURL(url);
  },

  listAuditLogs: (params: {
    page?: number;
    limit?: number;
    search?: string;
    action?: string;
    entityType?: string;
    startDate?: string;
    endDate?: string;
  }) => {
    const qs = new URLSearchParams({
      page: String(params.page ?? 1),
      limit: String(params.limit ?? 20),
    });
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.action?.trim()) qs.set('action', params.action.trim());
    if (params.entityType?.trim()) qs.set('entityType', params.entityType.trim());
    if (params.startDate) qs.set('startDate', params.startDate);
    if (params.endDate) qs.set('endDate', params.endDate);
    return apiRequestWithMeta<AuditLogEntry[]>(`/admin/audit-logs?${qs.toString()}`);
  },

  // Assignments Admin
  listAssignments: (courseId?: string) => {
    const qs = courseId ? `?courseId=${encodeURIComponent(courseId)}` : '';
    return apiRequest<AdminAssignmentSummary[]>(`/admin/assignments${qs}`);
  },

  createAssignment: (payload: {
    courseId: string;
    title: string;
    instructions: string;
    maxMarks: number;
    dueDate?: string | null;
  }) =>
    apiRequest<AdminAssignmentSummary>('/admin/assignments', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  deleteAssignment: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/admin/assignments/${id}`, {
      method: 'DELETE',
    }),

  listAssignmentSubmissions: (assignmentId: string) =>
    apiRequest<AdminAssignmentSubmissionItem[]>(`/admin/assignments/${assignmentId}/submissions`),

  gradeSubmission: (
    submissionId: string,
    payload: { marksObtained: number; feedback?: string | null },
  ) =>
    apiRequest<AdminAssignmentSubmissionItem>(
      `/admin/assignments/submissions/${submissionId}/grade`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
    ),

  // Certificates Admin
  listCertificateTemplates: () =>
    apiRequest<AdminCertificateTemplateItem[]>('/admin/certificates/templates'),

  createCertificateTemplate: (payload: Record<string, unknown>) =>
    apiRequest<AdminCertificateTemplateItem>('/admin/certificates/templates', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCertificateTemplate: (id: string, payload: Record<string, unknown>) =>
    apiRequest<AdminCertificateTemplateItem>(`/admin/certificates/templates/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listIssuedCertificates: (page = 1, limit = 20, search = '') => {
    const qs = new URLSearchParams({ page: String(page), limit: String(limit) });
    if (search.trim()) qs.set('search', search.trim());
    return apiRequestWithMeta<AdminIssuedCertificateItem[]>(`/admin/certificates?${qs.toString()}`);
  },

  issueCertificateManual: (payload: {
    userId: string;
    templateId: string;
    courseId?: string | null;
    testSeriesId?: string | null;
  }) =>
    apiRequest<AdminIssuedCertificateItem>('/admin/certificates/issue', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  revokeCertificate: (id: string) =>
    apiRequest<{ deleted: boolean }>(`/admin/certificates/${id}`, {
      method: 'DELETE',
    }),
};
