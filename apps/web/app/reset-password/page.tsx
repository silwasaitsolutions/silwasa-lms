'use client';

import { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordSchema } from '@lms/shared';
import type { z } from 'zod';
import { LockKeyhole, ArrowLeft } from 'lucide-react';
import { resetPassword } from '@/services/auth.service';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type ResetValues = z.infer<typeof resetPasswordSchema>;

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const tokenParam = searchParams.get('token') || '';
  const [done, setDone] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ResetValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token: tokenParam },
  });

  const onSubmit = async (values: ResetValues) => {
    setErrorMsg(null);
    try {
      await resetPassword(values);
      setDone(true);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to reset password.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-4">
        <Link
          href="/login"
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Login
        </Link>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <LockKeyhole className="h-5 w-5 text-primary" />
              <CardTitle>Reset Password</CardTitle>
            </div>
            <CardDescription>Choose a new strong password for your account.</CardDescription>
          </CardHeader>
          <CardContent>
            {done ? (
              <Alert variant="success">
                <p>Your password has been reset.</p>
                <Link href="/login" className="mt-2 inline-block font-medium underline">
                  Sign in with your new password
                </Link>
              </Alert>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {errorMsg ? <Alert variant="destructive">{errorMsg}</Alert> : null}

                <div className="space-y-1.5">
                  <Label htmlFor="token">Reset Token</Label>
                  <Input id="token" {...register('token')} />
                  {errors.token ? (
                    <p className="text-xs text-destructive">{errors.token.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="password">New Password</Label>
                  <Input id="password" type="password" {...register('password')} />
                  {errors.password ? (
                    <p className="text-xs text-destructive">{errors.password.message}</p>
                  ) : null}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="confirmPassword">Confirm Password</Label>
                  <Input id="confirmPassword" type="password" {...register('confirmPassword')} />
                  {errors.confirmPassword ? (
                    <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
                  ) : null}
                </div>

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? 'Resetting...' : 'Reset Password'}
                </Button>
              </form>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading reset form...</div>}>
      <ResetPasswordForm />
    </Suspense>
  );
}
