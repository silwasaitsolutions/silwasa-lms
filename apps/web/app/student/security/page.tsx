'use client';

import { StudentShell } from '@/components/layout/StudentShell';
import { AccountSecurityPanel } from '@/components/auth/AccountSecurityPanel';

export default function StudentSecurityPage() {
  return (
    <StudentShell>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Account Security</h1>
          <p className="text-sm text-muted-foreground">
            Manage your password and active login sessions.
          </p>
        </div>
        <AccountSecurityPanel />
      </div>
    </StudentShell>
  );
}
