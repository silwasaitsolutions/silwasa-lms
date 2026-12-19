import type {
  PublicCertificateVerification,
  StudentAssignmentItem,
  StudentCertificateItem,
  StudentCertificatesResponse,
  StudentOverviewData,
} from '@lms/shared';
import { apiRequest } from '@/lib/apiClient';

export type StudentProfileRecord = {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  avatarUrl: string | null;
  emailVerifiedAt: string | null;
  studentProfile: {
    classGrade: string | null;
    academicSession: string | null;
    board: string | null;
    schoolName: string | null;
    city: string | null;
    state: string | null;
    displayName: string | null;
  } | null;
};

export const studentPortalService = {
  getOverview: () => apiRequest<StudentOverviewData>('/student/overview'),

  getProfile: () => apiRequest<StudentProfileRecord>('/student/profile'),

  updateProfile: (payload: {
    fullName: string;
    phone?: string | null;
    classGrade?: string | null;
    academicSession?: string | null;
    board?: string | null;
    schoolName?: string | null;
    city?: string | null;
    state?: string | null;
    displayName?: string | null;
  }) =>
    apiRequest<StudentProfileRecord>('/student/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  listAssignments: () => apiRequest<StudentAssignmentItem[]>('/student/assignments'),

  submitAssignment: (
    assignmentId: string,
    payload: { submissionText?: string; attachmentUrl?: string | null },
  ) =>
    apiRequest<NonNullable<StudentAssignmentItem['submission']>>(
      `/student/assignments/${assignmentId}/submit`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
    ),

  listCertificates: () => apiRequest<StudentCertificatesResponse>('/student/certificates'),

  claimCourseCertificate: (courseId: string) =>
    apiRequest<StudentCertificateItem>(`/student/courses/${courseId}/certificate`, {
      method: 'POST',
    }),

  verifyCertificatePublic: (certificateNumber: string) =>
    apiRequest<PublicCertificateVerification>(
      `/public/certificates/verify/${encodeURIComponent(certificateNumber)}`,
    ),
};
