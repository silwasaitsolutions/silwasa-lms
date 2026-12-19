'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS } from '@lms/shared';
import { Save } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchAdminSettings, saveAdminSettings } from '@/services/cms.service';

type SettingField = {
  key: string;
  group: 'general' | 'appearance' | 'seo' | 'system';
  label: string;
  isPublic: boolean;
  type: 'text' | 'boolean' | 'color';
};

const SETTING_FIELDS: SettingField[] = [
  { key: 'general.siteName', group: 'general', label: 'Website Name', isPublic: true, type: 'text' },
  { key: 'general.tagline', group: 'general', label: 'Website Tagline', isPublic: true, type: 'text' },
  { key: 'general.logoUrl', group: 'general', label: 'Logo URL', isPublic: true, type: 'text' },
  { key: 'general.faviconUrl', group: 'general', label: 'Favicon URL', isPublic: true, type: 'text' },
  { key: 'general.websiteUrl', group: 'general', label: 'Website URL', isPublic: true, type: 'text' },
  { key: 'general.contactEmail', group: 'general', label: 'Contact Email', isPublic: true, type: 'text' },
  { key: 'general.phone', group: 'general', label: 'Phone Number', isPublic: true, type: 'text' },
  { key: 'general.address', group: 'general', label: 'Address', isPublic: true, type: 'text' },
  { key: 'general.timezone', group: 'general', label: 'Timezone', isPublic: true, type: 'text' },
  { key: 'general.dateFormat', group: 'general', label: 'Date Format', isPublic: true, type: 'text' },
  { key: 'general.currency', group: 'general', label: 'Currency', isPublic: true, type: 'text' },
  { key: 'general.defaultLanguage', group: 'general', label: 'Default Language', isPublic: true, type: 'text' },

  { key: 'appearance.primaryColor', group: 'appearance', label: 'Primary Color', isPublic: true, type: 'color' },
  { key: 'appearance.secondaryColor', group: 'appearance', label: 'Secondary Color', isPublic: true, type: 'color' },
  { key: 'appearance.accentColor', group: 'appearance', label: 'Accent Color', isPublic: true, type: 'color' },
  { key: 'appearance.backgroundColor', group: 'appearance', label: 'Background Color', isPublic: true, type: 'color' },
  { key: 'appearance.footerCopyright', group: 'appearance', label: 'Footer Copyright Text', isPublic: true, type: 'text' },

  { key: 'seo.defaultMetaTitle', group: 'seo', label: 'Default Meta Title', isPublic: true, type: 'text' },
  { key: 'seo.defaultMetaDescription', group: 'seo', label: 'Default Meta Description', isPublic: true, type: 'text' },
  { key: 'seo.defaultOgImage', group: 'seo', label: 'Default Open Graph Image URL', isPublic: true, type: 'text' },
  { key: 'seo.googleVerification', group: 'seo', label: 'Google Site Verification Code', isPublic: true, type: 'text' },
  { key: 'seo.analyticsId', group: 'seo', label: 'Analytics Measurement ID', isPublic: true, type: 'text' },

  { key: 'system.maintenanceMode', group: 'system', label: 'Maintenance Mode', isPublic: true, type: 'boolean' },
  { key: 'system.registrationEnabled', group: 'system', label: 'Allow Student Registration', isPublic: true, type: 'boolean' },
  { key: 'system.allowDuplicatePhone', group: 'system', label: 'Allow Duplicate Phone Numbers', isPublic: false, type: 'boolean' },
];

export default function AdminSettingsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'general' | 'appearance' | 'seo' | 'system'>('general');
  const [values, setValues] = useState<Record<string, unknown>>({});
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const settingsQuery = useQuery({
    queryKey: ['admin', 'settings'],
    queryFn: fetchAdminSettings,
  });

  useEffect(() => {
    if (!settingsQuery.data) return;
    const map: Record<string, unknown> = {};
    for (const row of settingsQuery.data) {
      map[row.key] = row.value;
    }
    setValues(map);
  }, [settingsQuery.data]);

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = SETTING_FIELDS.map((field) => ({
        key: field.key,
        group: field.group,
        isPublic: field.isPublic,
        value:
          values[field.key] !== undefined
            ? values[field.key]
            : field.type === 'boolean'
              ? false
              : '',
      }));
      return saveAdminSettings(payload);
    },
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Website & SEO settings saved to MySQL.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save settings.',
      });
    },
  });

  const visibleFields = SETTING_FIELDS.filter((f) => f.group === activeTab);

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.SETTINGS_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Website &amp; SEO Settings</h1>
              <p className="text-sm text-muted-foreground">
                Database-driven branding, appearance, SEO metadata, and system flags.
              </p>
            </div>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              <Save className="h-4 w-4" />
              {saveMutation.isPending ? 'Saving...' : 'Save All Settings'}
            </Button>
          </div>

          {feedback ? (
            <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
              {feedback.text}
            </Alert>
          ) : null}

          <div className="flex flex-wrap gap-2 border-b pb-3">
            {(['general', 'appearance', 'seo', 'system'] as const).map((tab) => (
              <Button
                key={tab}
                size="sm"
                variant={activeTab === tab ? 'default' : 'outline'}
                onClick={() => setActiveTab(tab)}
                className="capitalize"
              >
                {tab}
              </Button>
            ))}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="capitalize">{activeTab} Settings</CardTitle>
              <CardDescription>
                Changes update public API configuration immediately.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {settingsQuery.isLoading ? (
                <Skeleton className="h-48 w-full" />
              ) : (
                <div className="grid gap-4 sm:grid-cols-2">
                  {visibleFields.map((field) => {
                    const currentVal = values[field.key];
                    if (field.type === 'boolean') {
                      return (
                        <label
                          key={field.key}
                          className="flex items-center justify-between rounded-lg border p-3 text-sm sm:col-span-2"
                        >
                          <span className="font-medium">{field.label}</span>
                          <input
                            type="checkbox"
                            checked={Boolean(currentVal)}
                            onChange={(e) =>
                              setValues((prev) => ({ ...prev, [field.key]: e.target.checked }))
                            }
                          />
                        </label>
                      );
                    }

                    return (
                      <div key={field.key} className="space-y-1.5">
                        <Label htmlFor={field.key}>{field.label}</Label>
                        <Input
                          id={field.key}
                          type={field.type === 'color' ? 'color' : 'text'}
                          value={typeof currentVal === 'string' ? currentVal : ''}
                          onChange={(e) =>
                            setValues((prev) => ({ ...prev, [field.key]: e.target.value }))
                          }
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
