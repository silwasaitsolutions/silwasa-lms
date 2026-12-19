import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { AppProviders } from '@/components/providers/AppProviders';
import LoginPage from '@/app/login/page';
import RegisterPage from '@/app/register/page';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => '/login',
}));

describe('Phase 2 Auth Pages', () => {
  it('renders login form with email, password, forgot password, and registration link', () => {
    render(
      <AppProviders>
        <LoginPage />
      </AppProviders>,
    );

    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Password/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Forgot password\?/i })).toHaveAttribute(
      'href',
      '/forgot-password',
    );
    expect(screen.getByRole('link', { name: /Create an account/i })).toHaveAttribute(
      'href',
      '/register',
    );
  });

  it('renders complete student registration fields', () => {
    render(
      <AppProviders>
        <RegisterPage />
      </AppProviders>,
    );

    expect(screen.getByLabelText(/Full Name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Email Address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Phone Number/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Class \/ Grade/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Academic Session/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/Board \/ Exam Track/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Register Student Account/i })).toBeInTheDocument();
  });
});
