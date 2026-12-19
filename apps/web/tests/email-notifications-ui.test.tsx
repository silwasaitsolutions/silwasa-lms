import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PERMISSIONS, ROLE_CODES } from '@lms/shared';
import AdminEmailPage from '@/app/admin/email/page';
import StudentNotificationsPage from '@/app/student/notifications/page';
import { AppProviders } from '@/components/providers/AppProviders';
import { communicationsService } from '@/services/communications.service';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/admin/email',
}));

vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    data: {
      id: 'user-1',
      fullName: 'Super Admin',
      email: 'admin@example.com',
      roles: [ROLE_CODES.SUPER_ADMIN],
      permissions: Object.values(PERMISSIONS),
    },
    isLoading: false,
  }),
  useLogout: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

describe('Phase 7 Email & Notifications UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    cleanup();
  });

  it('renders SMTP provider presets, templates tab, and email logs retry tab', async () => {
    vi.spyOn(communicationsService, 'getEmailConfig').mockResolvedValue({
      id: 'cfg-1',
      provider: 'GMAIL',
      isEnabled: true,
      host: 'smtp.gmail.com',
      port: 587,
      username: 'academy@gmail.com',
      hasPassword: true,
      encryption: 'TLS',
      fromName: 'LMS Academy',
      fromEmail: 'academy@gmail.com',
      replyToEmail: null,
      lastTestedAt: new Date().toISOString(),
      lastTestSuccess: true,
      lastTestError: null,
      updatedAt: new Date().toISOString(),
    });
    vi.spyOn(communicationsService, 'listEmailTemplates').mockResolvedValue([
      {
        id: 'tpl-1',
        code: 'email_verification',
        name: 'Email Verification',
        subject: 'Verify your email',
        htmlBody: '<p>Verify {{verification_link}}</p>',
        textBody: 'Verify {{verification_link}}',
        isActive: true,
        updatedAt: new Date().toISOString(),
      },
    ]);
    vi.spyOn(communicationsService, 'listEmailLogs').mockResolvedValue({
      data: [
        {
          id: 'log-1',
          templateCode: 'email_verification',
          toEmail: 'student@example.com',
          subject: 'Verify email',
          status: 'FAILED',
          attempts: 1,
          errorMessage: 'Connection timeout',
          sentAt: null,
          createdAt: new Date().toISOString(),
        },
      ],
      meta: { page: 1, limit: 15, total: 1, totalPages: 1 },
    });

    render(
      <AppProviders>
        <AdminEmailPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Verified & Connected/i)).toBeInTheDocument();
    });
    expect(screen.getByLabelText(/SMTP Host/i)).toHaveValue('smtp.gmail.com');

    fireEvent.click(screen.getByRole('button', { name: /SendGrid SMTP/i }));
    expect(screen.getByLabelText(/SMTP Host/i)).toHaveValue('smtp.sendgrid.net');

    fireEvent.click(screen.getByRole('button', { name: /Templates/i }));
    await waitFor(() => {
      expect(screen.getByText('Email Verification')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Email Logs/i }));
    await waitFor(() => {
      expect(screen.getByText('student@example.com')).toBeInTheDocument();
    });
    expect(screen.getByRole('button', { name: /Retry/i })).toBeInTheDocument();
  });

  it('renders student notifications and marks an alert as read', async () => {
    vi.spyOn(communicationsService, 'listMyNotifications').mockResolvedValue({
      data: {
        items: [
          {
            id: 'n-1',
            userId: 'user-1',
            title: 'Payment Verified',
            message: 'Your order is confirmed.',
            type: 'SUCCESS',
            linkUrl: '/student/orders',
            isRead: false,
            readAt: null,
            createdAt: new Date().toISOString(),
          },
        ],
        unreadCount: 1,
      },
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
    });
    const markSpy = vi
      .spyOn(communicationsService, 'markNotificationRead')
      .mockResolvedValue({
        id: 'n-1',
        userId: 'user-1',
        title: 'Payment Verified',
        message: 'Your order is confirmed.',
        type: 'SUCCESS',
        linkUrl: '/student/orders',
        isRead: true,
        readAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
      });

    render(
      <AppProviders>
        <StudentNotificationsPage />
      </AppProviders>,
    );

    await waitFor(() => {
      expect(screen.getByText('Payment Verified')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Mark Read/i }));
    await waitFor(() => {
      expect(markSpy).toHaveBeenCalledWith('n-1');
    });
  });
});
