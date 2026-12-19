import type { AuthSessionInfo, AuthUser } from '@lms/shared';
import { apiRequest } from '@/lib/apiClient';

export type RegisterStudentInput = {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  classGrade: string;
  academicSession: string;
  board: string;
  schoolName?: string;
  city?: string;
  state?: string;
  termsAccepted: true;
};

export async function fetchCurrentUser(): Promise<AuthUser> {
  const res = await apiRequest<{ user: AuthUser }>('/auth/me');
  return res.user;
}

export async function loginUser(input: { email: string; password: string }): Promise<AuthUser> {
  const res = await apiRequest<{ user: AuthUser }>('/auth/login', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  return res.user;
}

export async function registerStudent(
  input: RegisterStudentInput,
): Promise<{ user: AuthUser; verificationRequired: boolean }> {
  return apiRequest<{ user: AuthUser; verificationRequired: boolean }>('/auth/register', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function verifyEmail(
  input: { token: string } | { email: string; otp: string },
): Promise<{ verified: true }> {
  return apiRequest<{ verified: true }>('/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function resendVerification(email: string): Promise<{ sent: boolean }> {
  return apiRequest<{ sent: boolean }>('/auth/resend-verification', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function logoutUser(): Promise<void> {
  await apiRequest<{ loggedOut: boolean }>('/auth/logout', {
    method: 'POST',
    skipAuthRefresh: true,
  });
}

export async function forgotPassword(email: string): Promise<{ requested: boolean }> {
  return apiRequest<{ requested: boolean }>('/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export async function resetPassword(input: {
  token: string;
  password: string;
  confirmPassword: string;
}): Promise<{ reset: boolean }> {
  return apiRequest<{ reset: boolean }>('/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function changePassword(input: {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}): Promise<{ changed: boolean }> {
  return apiRequest<{ changed: boolean }>('/auth/change-password', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function fetchActiveSessions(): Promise<AuthSessionInfo[]> {
  return apiRequest<AuthSessionInfo[]>('/auth/sessions');
}

export async function revokeActiveSession(sessionId: string): Promise<{ revoked: boolean }> {
  return apiRequest<{ revoked: boolean }>(`/auth/sessions/${sessionId}`, {
    method: 'DELETE',
  });
}
