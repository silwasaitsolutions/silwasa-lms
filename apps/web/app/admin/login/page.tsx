'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { loginSchema, PERMISSIONS, ROLE_CODES } from '@lms/shared';
import type { z } from 'zod';
import { ShieldCheck, ArrowLeft } from 'lucide-react';
import { AUTH_ME_QUERY_KEY } from '@/hooks/useAuth';
import { loginUser, logoutUser } from '@/services/auth.service';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type LoginValues = z.infer<typeof loginSchema>;

export default function AdminLoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
  });

  const onSubmit = async (values: LoginValues) => {
    setErrorMsg(null);
    try {
      const user = await loginUser(values);
      const canAccessAdmin =
        user.roles.includes(ROLE_CODES.SUPER_ADMIN) ||
        user.permissions.includes(PERMISSIONS.DASHBOARD_VIEW);

      if (!canAccessAdmin) {
        await logoutUser();
        setErrorMsg('This account does not have administrative access.');
        return;
      }

      queryClient.setQueryData(AUTH_ME_QUERY_KEY, user);
      router.push('/admin');
    } catch (error) {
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
              <ShieldCheck className="h-5 w-5 text-primary" />
              <CardTitle>Super Admin Login</CardTitle>
            </div>
            <CardDescription>
              Authorized administrators, instructors, and staff only.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              {errorMsg ? <Alert variant="destructive">{errorMsg}</Alert> : null}

              <div className="space-y-1.5">
                <Label htmlFor="admin-email">Email Address</Label>
                <Input id="admin-email" type="email" autoComplete="email" {...register('email')} />
                {errors.email ? (
                  <p className="text-xs text-destructive">{errors.email.message}</p>
                ) : null}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="admin-password">Password</Label>
                <Input
                  id="admin-password"
                  type="password"
                  autoComplete="current-password"
                  {...register('password')}
                />
                {errors.password ? (
                  <p className="text-xs text-destructive">{errors.password.message}</p>
                ) : null}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? 'Authenticating...' : 'Sign In to Admin Console'}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
