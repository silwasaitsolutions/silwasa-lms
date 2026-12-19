'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ROLE_CODES } from '@lms/shared';
import { ShieldAlert } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';

type AuthGuardProps = {
  children: React.ReactNode;
  loginPath?: string;
  requiredRoles?: string[];
  requiredPermissions?: string[];
};

export function AuthGuard({
  children,
  loginPath = '/login',
  requiredRoles,
  requiredPermissions,
}: AuthGuardProps) {
  const router = useRouter();
  const { data: user, isLoading, isError } = useAuth();

  useEffect(() => {
    if (!isLoading && (isError || !user)) {
      router.replace(loginPath);
    }
  }, [isLoading, isError, user, loginPath, router]);

  if (isLoading || !user) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-8">
        <Skeleton className="h-8 w-56" />
        <Skeleton className="h-32 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  const isSuperAdmin = user.roles.includes(ROLE_CODES.SUPER_ADMIN);
  const roleAuthorized =
    !requiredRoles ||
    requiredRoles.length === 0 ||
    isSuperAdmin ||
    requiredRoles.some((role) => user.roles.includes(role));

  const permissionAuthorized =
    !requiredPermissions ||
    requiredPermissions.length === 0 ||
    isSuperAdmin ||
    requiredPermissions.every((perm) => user.permissions.includes(perm));

  if (!roleAuthorized || !permissionAuthorized) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <Card className="max-w-md">
          <CardHeader>
            <div className="flex items-center gap-2 text-destructive">
              <ShieldAlert className="h-5 w-5" />
              <CardTitle>Access Denied</CardTitle>
            </div>
            <CardDescription>
              Your account does not have the required permissions to view this area.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex gap-3">
            <Button asChild variant="outline">
              <Link href="/">Return Home</Link>
            </Button>
            {user.roles.includes(ROLE_CODES.STUDENT) ? (
              <Button asChild>
                <Link href="/student/dashboard">Student Dashboard</Link>
              </Button>
            ) : null}
          </CardContent>
        </Card>
      </div>
    );
  }

  return <>{children}</>;
}
