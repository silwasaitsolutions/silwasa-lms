'use client';

import { AdminShell } from '@/components/layout/AdminShell';
import { AccountSecurityPanel } from '@/components/auth/AccountSecurityPanel';

export default function AdminAccountPage() {
  return (
    <AdminShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Admin Account Security</h1>
          <p className="text-sm text-muted-foreground">
            Update your administrator password and manage active sessions.
          </p>
        </div>
        <AccountSecurityPanel />
      </div>
    </AdminShell>
  );
}
