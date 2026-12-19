'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { MailCheck, ArrowLeft } from 'lucide-react';
import { resendVerification, verifyEmail } from '@/services/auth.service';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const tokenParam = searchParams.get('token');
  const emailParam = searchParams.get('email') || '';

  const [email, setEmail] = useState(emailParam);
  const [otp, setOtp] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!tokenParam) return;
    setSubmitting(true);
    verifyEmail({ token: tokenParam })
      .then(() => {
        setErrorMsg(null);
        setStatusMsg('Email verified successfully! You can now sign in.');
      })
      .catch((error) => {
        setErrorMsg(error instanceof Error ? error.message : 'Verification failed.');
      })
      .finally(() => setSubmitting(false));
  }, [tokenParam]);

  const handleOtpVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await verifyEmail({ email, otp });
      setStatusMsg('Email verified successfully! You can now sign in.');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Invalid OTP.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (!email) {
      setErrorMsg('Enter your email address to resend verification.');
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    setStatusMsg(null);
    try {
      await resendVerification(email);
      setStatusMsg('If the account is pending verification, a new verification email was queued.');
    } catch (error) {
      setErrorMsg(error instanceof Error ? error.message : 'Unable to resend.');
    } finally {
      setSubmitting(false);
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
              <MailCheck className="h-5 w-5 text-primary" />
              <CardTitle>Verify Email Address</CardTitle>
            </div>
            <CardDescription>
              Enter the 6-digit OTP sent to your email or open your verification link.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {statusMsg ? (
              <Alert variant="success">
                <p>{statusMsg}</p>
                <Link href="/login" className="mt-2 inline-block font-medium underline">
                  Proceed to Login
                </Link>
              </Alert>
            ) : null}
            {errorMsg ? <Alert variant="destructive">{errorMsg}</Alert> : null}

            <form onSubmit={handleOtpVerify} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="verify-email">Email Address</Label>
                <Input
                  id="verify-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="verify-otp">6-Digit OTP</Label>
                <Input
                  id="verify-otp"
                  value={otp}
                  onChange={(e) => setOtp(e.target.value)}
                  placeholder="123456"
                  maxLength={6}
                  required
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" className="flex-1" disabled={submitting}>
                  {submitting ? 'Verifying...' : 'Verify OTP'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => void handleResend()}
                  disabled={submitting}
                >
                  Resend
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-sm">Loading verification...</div>}>
      <VerifyEmailContent />
    </Suspense>
  );
}
