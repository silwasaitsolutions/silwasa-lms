'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  AdminPaymentGatewayConfigSummary,
  PaymentGatewayProviderKind,
} from '@lms/shared';
import { CreditCard, ShieldCheck } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { ApiClientError } from '@/lib/apiClient';
import { paymentsService } from '@/services/payments.service';

type FieldMeta = {
  key: string;
  label: string;
  secret: boolean;
  required: boolean;
};

const GATEWAY_DEFINITIONS: Record<
  PaymentGatewayProviderKind,
  { name: string; description: string; fields: FieldMeta[] }
> = {
  RAZORPAY: {
    name: 'Razorpay',
    description: 'Razorpay Standard Checkout, Orders API, HMAC Signature & Webhooks.',
    fields: [
      { key: 'keyId', label: 'Key ID', secret: false, required: true },
      { key: 'keySecret', label: 'Key Secret', secret: true, required: true },
      { key: 'webhookSecret', label: 'Webhook Secret', secret: true, required: false },
    ],
  },
  PHONEPE: {
    name: 'PhonePe PG',
    description: 'PhonePe Standard Checkout v1/v2 with X-VERIFY SHA-256 verification.',
    fields: [
      { key: 'merchantId', label: 'Merchant ID', secret: false, required: true },
      { key: 'saltKey', label: 'Salt Key', secret: true, required: true },
      { key: 'saltIndex', label: 'Salt Index', secret: false, required: false },
      { key: 'clientId', label: 'Client ID (v2 Optional)', secret: false, required: false },
      { key: 'clientSecret', label: 'Client Secret (v2 Optional)', secret: true, required: false },
    ],
  },
  CASHFREE: {
    name: 'Cashfree Payments',
    description: 'Cashfree Orders API (2023-08-01), Checkout SDK & HMAC Webhooks.',
    fields: [
      { key: 'appId', label: 'App ID / Client ID', secret: false, required: true },
      { key: 'secretKey', label: 'Secret Key', secret: true, required: true },
      { key: 'webhookSecret', label: 'Webhook Secret (Optional)', secret: true, required: false },
    ],
  },
  PAYU: {
    name: 'PayU Money',
    description: 'PayU Hosted Checkout with SHA-512 forward/reverse hash & Webhooks.',
    fields: [
      { key: 'merchantKey', label: 'Merchant Key', secret: false, required: true },
      { key: 'merchantSalt', label: 'Merchant Salt', secret: true, required: true },
    ],
  },
};

const PROVIDERS: PaymentGatewayProviderKind[] = ['RAZORPAY', 'PHONEPE', 'CASHFREE', 'PAYU'];

export default function AdminPaymentGatewaysPage() {
  const queryClient = useQueryClient();
  const [activeProvider, setActiveProvider] = useState<PaymentGatewayProviderKind>('RAZORPAY');
  const [isEnabled, setIsEnabled] = useState(false);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [displayOrder, setDisplayOrder] = useState(0);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const gatewaysQuery = useQuery({
    queryKey: ['admin', 'payment-gateways'],
    queryFn: paymentsService.listAdminGateways,
  });

  const activeConfig: AdminPaymentGatewayConfigSummary | undefined = gatewaysQuery.data?.find(
    (g) => g.provider === activeProvider,
  );

  useEffect(() => {
    if (!activeConfig) return;
    setIsEnabled(activeConfig.isEnabled);
    setIsLiveMode(activeConfig.isLiveMode);
    setDisplayOrder(activeConfig.displayOrder);
    const nextFields: Record<string, string> = {};
    for (const f of GATEWAY_DEFINITIONS[activeProvider].fields) {
      const preview = activeConfig.credentialsPreview[f.key];
      nextFields[f.key] = !f.secret && typeof preview === 'string' ? preview : '';
    }
    setFormValues(nextFields);
  }, [activeProvider, activeConfig]);

  const saveMutation = useMutation({
    mutationFn: () =>
      paymentsService.updateAdminGateway(activeProvider, {
        isEnabled,
        isLiveMode,
        displayOrder: Number(displayOrder) || 0,
        credentials: formValues,
      }),
    onSuccess: (updated) => {
      setFeedback({ type: 'success', text: `${updated.provider} settings saved securely.` });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'payment-gateways'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof ApiClientError ? err.message : 'Failed to save gateway settings.',
      });
    },
  });

  const def = GATEWAY_DEFINITIONS[activeProvider];
  const apiBase = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';
  const webhookUrl = `${apiBase}/webhooks/payments/${activeProvider}`;

  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold">Payment Gateway Settings</h1>
          <p className="text-sm text-muted-foreground">
            Configure Razorpay, PhonePe, Cashfree, and PayU. Credentials are encrypted with
            AES-256-GCM at rest and never exposed in client APIs.
          </p>
        </div>

        {feedback ? (
          <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
            {feedback.text}
          </Alert>
        ) : null}

        {gatewaysQuery.isLoading ? (
          <Skeleton className="h-72 w-full" />
        ) : (
          <div className="grid gap-6 md:grid-cols-4">
            <div className="space-y-2 md:col-span-1">
              {PROVIDERS.map((provider) => {
                const row = gatewaysQuery.data?.find((g) => g.provider === provider);
                const selected = activeProvider === provider;
                return (
                  <button
                    key={provider}
                    type="button"
                    onClick={() => {
                      setFeedback(null);
                      setActiveProvider(provider);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg border p-3 text-left transition-colors ${
                      selected
                        ? 'border-primary bg-primary/5 ring-1 ring-primary'
                        : 'border-border hover:bg-muted/40'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <CreditCard className="h-4 w-4 text-primary" />
                      <span className="text-sm font-medium">
                        {GATEWAY_DEFINITIONS[provider].name}
                      </span>
                    </div>
                    <Badge variant={row?.isEnabled ? 'success' : 'secondary'}>
                      {row?.isEnabled ? 'Enabled' : 'Disabled'}
                    </Badge>
                  </button>
                );
              })}
            </div>

            <Card className="md:col-span-3">
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>{def.name} Configuration</CardTitle>
                    <CardDescription>{def.description}</CardDescription>
                  </div>
                  <Badge variant={isLiveMode ? 'success' : 'warning'}>
                    {isLiveMode ? 'LIVE MODE' : 'TEST / SANDBOX MODE'}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-3">
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm">
                    <input
                      type="checkbox"
                      checked={isEnabled}
                      onChange={(e) => setIsEnabled(e.target.checked)}
                    />
                    <span className="font-medium">Enable Gateway</span>
                  </label>

                  <label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 text-sm">
                    <input
                      type="checkbox"
                      checked={isLiveMode}
                      onChange={(e) => setIsLiveMode(e.target.checked)}
                    />
                    <span className="font-medium">Live Production Mode</span>
                  </label>

                  <div className="space-y-1">
                    <Label htmlFor="gw-order">Display Priority</Label>
                    <Input
                      id="gw-order"
                      type="number"
                      min={0}
                      value={displayOrder}
                      onChange={(e) => setDisplayOrder(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {def.fields.map((field) => {
                    const hasStoredSecret =
                      field.secret && activeConfig?.credentialsPreview[field.key] === true;
                    return (
                      <div key={field.key} className="space-y-1.5">
                        <Label htmlFor={`field-${field.key}`}>
                          {field.label}{' '}
                          {field.required ? <span className="text-destructive">*</span> : null}
                        </Label>
                        <Input
                          id={`field-${field.key}`}
                          type={field.secret ? 'password' : 'text'}
                          value={formValues[field.key] ?? ''}
                          onChange={(e) =>
                            setFormValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                          placeholder={
                            hasStoredSecret
                              ? 'Stored securely (enter new value to rotate)'
                              : `Enter ${field.label}`
                          }
                        />
                        {hasStoredSecret ? (
                          <p className="flex items-center gap-1 text-xs text-emerald-600">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Secret saved in encrypted vault
                          </p>
                        ) : null}
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-md bg-muted/50 p-3 text-xs">
                  <p className="font-medium text-foreground">Webhook Callback URL</p>
                  <code className="mt-1 block break-all text-muted-foreground">{webhookUrl}</code>
                </div>

                <div className="flex justify-end">
                  <Button
                    type="button"
                    disabled={saveMutation.isPending}
                    onClick={() => saveMutation.mutate()}
                  >
                    {saveMutation.isPending ? 'Saving...' : `Save ${def.name} Settings`}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </AdminShell>
  );
}
