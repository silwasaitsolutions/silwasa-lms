'use client';

import { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import type { PublicCertificateVerification, PublicSiteConfig } from '@lms/shared';
import { Award, CheckCircle2, Search, XCircle } from 'lucide-react';
import { PublicShell } from '@/components/layout/PublicShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { apiRequest, ApiClientError } from '@/lib/apiClient';
import { studentPortalService } from '@/services/studentPortal.service';

function VerifyCertificateInner() {
  const searchParams = useSearchParams();
  const initialId = searchParams.get('id') || '';

  const [certIdInput, setCertIdInput] = useState(initialId);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<PublicCertificateVerification | null>(null);

  const runVerify = async (code: string) => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    setLoading(true);
    setErrorMsg(null);
    setResult(null);
    try {
      const data = await studentPortalService.verifyCertificatePublic(clean);
      setResult(data);
    } catch (err) {
      setErrorMsg(
        err instanceof ApiClientError ? err.message : 'No matching certificate found.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialId) {
      void runVerify(initialId);
    }
  }, [initialId]);

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <Card>
        <CardHeader className="text-center">
          <Award className="mx-auto h-10 w-10 text-primary" />
          <CardTitle className="text-2xl">Certificate Verification</CardTitle>
          <CardDescription>
            Enter a unique Certificate ID to verify student completion authenticity.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              void runVerify(certIdInput);
            }}
          >
            <div className="flex-1">
              <Label htmlFor="cert-verify-id" className="sr-only">
                Certificate ID
              </Label>
              <Input
                id="cert-verify-id"
                value={certIdInput}
                onChange={(e) => setCertIdInput(e.target.value.toUpperCase())}
                placeholder="e.g. CERT-2026-AABBCCDD"
              />
            </div>
            <Button type="submit" disabled={!certIdInput.trim() || loading}>
              <Search className="h-4 w-4" />
              {loading ? 'Verifying...' : 'Verify'}
            </Button>
          </form>

          {errorMsg ? (
            <Alert variant="destructive">
              <div className="flex items-center gap-2">
                <XCircle className="h-4 w-4" />
                <span>{errorMsg}</span>
              </div>
            </Alert>
          ) : null}

          {result ? (
            <div className="space-y-3 rounded-lg border p-4 text-sm">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-2 font-semibold">
                  {result.valid ? (
                    <>
                      <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                      Authentic Certificate
                    </>
                  ) : (
                    <>
                      <XCircle className="h-5 w-5 text-amber-600" />
                      Certificate Expired
                    </>
                  )}
                </span>
                <Badge variant={result.valid ? 'success' : 'warning'}>
                  {result.valid ? 'VALID' : 'EXPIRED'}
                </Badge>
              </div>
              <div className="grid gap-2 border-t pt-3 sm:grid-cols-2">
                <p>
                  <span className="text-muted-foreground">Recipient:</span>{' '}
                  <strong>{result.studentName}</strong>
                </p>
                <p>
                  <span className="text-muted-foreground">Certificate ID:</span>{' '}
                  <span className="font-mono">{result.certificateNumber}</span>
                </p>
                <p>
                  <span className="text-muted-foreground">Program:</span> {result.itemTitle}
                </p>
                <p>
                  <span className="text-muted-foreground">Issued:</span>{' '}
                  {new Date(result.issuedAt).toLocaleDateString()}
                </p>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}

export default function PublicCertificateVerifyPage() {
  const siteConfigQuery = useQuery({
    queryKey: ['public', 'site-config'],
    queryFn: () => apiRequest<PublicSiteConfig>('/public/site-config'),
  });

  return (
    <PublicShell config={siteConfigQuery.data ?? null}>
      <Suspense fallback={<Skeleton className="mx-auto my-12 h-72 max-w-2xl" />}>
        <VerifyCertificateInner />
      </Suspense>
    </PublicShell>
  );
}
