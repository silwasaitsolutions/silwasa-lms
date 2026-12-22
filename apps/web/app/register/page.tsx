'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerStudentSchema } from '@lms/shared';
import type { z } from 'zod';
import { UserPlus, ArrowLeft, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { registerStudent } from '@/services/auth.service';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

type RegisterFormValues = z.infer<typeof registerStudentSchema>;

export default function RegisterPage() {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [registeredEmail, setRegisteredEmail] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerStudentSchema),
    defaultValues: {
      termsAccepted: true,
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setErrorMsg(null);
    try {
      const res = await registerStudent(values);
      setRegisteredEmail(res.user.email);
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Registration failed.');
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-2xl space-y-4">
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
              <UserPlus className="h-5 w-5 text-primary" />
              <CardTitle>Student Registration</CardTitle>
            </div>
            <CardDescription>
              Create your student account to enroll in courses and online test series.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {registeredEmail ? (
              <div className="space-y-4">
                <Alert variant="success">
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <p className="font-semibold">Account created successfully</p>
                      <p className="mt-1">
                        A verification link and 6-digit OTP have been issued for{' '}
                        <strong>{registeredEmail}</strong>. Please verify your email before
                        logging in.
                      </p>
                    </div>
                  </div>
                </Alert>
                <div className="flex flex-wrap gap-3">
                  <Button asChild>
                    <Link href={`/verify-email?email=${encodeURIComponent(registeredEmail)}`}>
                      Verify Email Now
                    </Link>
                  </Button>
                  <Button asChild variant="outline">
                    <Link href="/login">Go to Login</Link>
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                {errorMsg ? <Alert variant="destructive">{errorMsg}</Alert> : null}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="fullName">Full Name *</Label>
                    <Input id="fullName" placeholder="Your Full Name" {...register('fullName')} />
                    {errors.fullName ? (
                      <p className="text-xs text-destructive">{errors.fullName.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="email">Email Address *</Label>
                    <Input id="email" type="email" placeholder="Email Id" {...register('email')} />
                    {errors.email ? (
                      <p className="text-xs text-destructive">{errors.email.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone">Phone Number *</Label>
                    <Input id="phone" placeholder="+1 9876543210" {...register('phone')} />
                    {errors.phone ? (
                      <p className="text-xs text-destructive">{errors.phone.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="classGrade">Class / Grade *</Label>
                    <Input id="classGrade" placeholder="e.g. Class 12 / Graduate" {...register('classGrade')} />
                    {errors.classGrade ? (
                      <p className="text-xs text-destructive">{errors.classGrade.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="academicSession">Academic Session *</Label>
                    <Input id="academicSession" placeholder="e.g. 2026-27" {...register('academicSession')} />
                    {errors.academicSession ? (
                      <p className="text-xs text-destructive">{errors.academicSession.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="board">Board / Exam Track *</Label>
                    <Input id="board" placeholder="Enter Your Board Name" {...register('board')} />
                    {errors.board ? (
                      <p className="text-xs text-destructive">{errors.board.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="schoolName">School / Institution (Optional)</Label>
                    <Input id="schoolName" {...register('schoolName')} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="city">City (Optional)</Label>
                      <Input id="city" {...register('city')} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="state">State (Optional)</Label>
                      <Input id="state" {...register('state')} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="password">Password *</Label>
                    <div className="relative">
                      <Input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        className="pr-10"
                        {...register('password')}
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                    {errors.password ? (
                      <p className="text-xs text-destructive">{errors.password.message}</p>
                    ) : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="confirmPassword">Confirm Password *</Label>
                    <div className="relative">
                      <Input
                        id="confirmPassword"
                        type={showConfirmPassword ? 'text' : 'password'}
                        className="pr-10"
                        {...register('confirmPassword')}
                      />
                      <button
                        type="button"
                        aria-label={
                          showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                        }
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground hover:text-foreground"
                      >
                        {showConfirmPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </button>
                    </div>
                    {errors.confirmPassword ? (
                      <p className="text-xs text-destructive">{errors.confirmPassword.message}</p>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-start gap-2 pt-2">
                  <input
                    id="termsAccepted"
                    type="checkbox"
                    className="mt-1 h-4 w-4 rounded border-input"
                    {...register('termsAccepted')}
                  />
                  <Label htmlFor="termsAccepted" className="text-xs font-normal text-muted-foreground">
                    I accept the Terms and Conditions and Privacy Policy.
                  </Label>
                </div>
                {errors.termsAccepted ? (
                  <p className="text-xs text-destructive">{errors.termsAccepted.message}</p>
                ) : null}

                <Button type="submit" className="w-full" disabled={isSubmitting}>
                  {isSubmitting ? 'Creating account...' : 'Register Student Account'}
                </Button>
              </form>
            )}

            <p className="mt-6 border-t pt-4 text-center text-sm text-muted-foreground">
              Already registered?{' '}
              <Link href="/login" className="font-medium text-primary hover:underline">
                Sign in
              </Link>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
