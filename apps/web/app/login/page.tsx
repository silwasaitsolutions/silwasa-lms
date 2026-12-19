'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { loginSchema, ROLE_CODES } from '@lms/shared';
import type { z } from 'zod';
import { LogIn, ArrowLeft } from 'lucide-react';
import { ApiClientError } from '@/lib/apiClient';
import { AUTH_ME_QUERY_KEY } from '@/hooks/useAuth';
import { loginUser } from '@/services/auth.service';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type LoginValues = z.infer<typeof loginSchema>;

function LoginFormContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    setErrorMsg(null);
    setNeedsVerification(false);
    try {
      const user = await loginUser(values);
      queryClient.setQueryData(AUTH_ME_QUERY_KEY, user);

      const redirect = searchParams.get('redirect');
      if (redirect && redirect.startsWith('/')) {
        router.push(redirect);
        return;
      }

      const isAdmin =
        user.roles.includes(ROLE_CODES.SUPER_ADMIN) ||
        user.roles.includes(ROLE_CODES.ADMIN) ||
        user.roles.includes(ROLE_CODES.INSTRUCTOR) ||
        user.roles.includes(ROLE_CODES.SUPPORT_STAFF);

      router.push(isAdmin ? '/admin' : '/student/dashboard');
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 'EMAIL_NOT_VERIFIED') {
        setNeedsVerification(true);
      }
      setErrorMsg(error instanceof Error ? error.message : 'Unable to sign in.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-4">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Website
        </Link>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <LogIn className="h-5 w-5 text-primary" />
              <CardTitle>Sign In</CardTitle>
            </div>
            <CardDescription>
              Access your courses, test series, and learning dashboard.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {errorMsg ? (
                <Alert variant="destructive">
                  <p>{errorMsg}</p>
                  {needsVerification ? (
                    <Link
                      href={`/verify-email?email=${encodeURIComponent(getValues('email') || '')}`}
                      className="mt-2 inline-block font-medium underline"
                    >
                      Verify or resend verification email
                    </Link>
                  ) : null}
                </Alert>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email Address</Label>
                <Input id="email" type="email" autoComplete="email" {...register('email')} />
                {errors.email ? (
                  <p className="text-xs text-destructive">{errors.email.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <Link
                    href="/forgot-password"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  {...register('password')}
                />
                {errors.password ? (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                ) : null}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Signing in...' : 'Sign In'}
              </Button>
            </form>

            <div className="mt-6 flex flex-col gap-2 border-t pt-4 text-center text-sm text-muted-foreground">
              <p>
                New student?{' '}
                <Link href="/register" className="font-medium text-primary hover:underline">
                  Create an account
                </Link>
              </p>
              <p>
                Administrator?{' '}
                <Link href="/admin/login" className="font-medium text-foreground hover:underline">
                  Admin Login
                </Link>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading sign in...</div>}>
      <LoginFormContent />
    </Suspense>
  );
}
