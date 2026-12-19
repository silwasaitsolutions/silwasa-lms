'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Award,
  Bell,
  BookOpen,
  ClipboardCheck,
  FileText,
  GraduationCap,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Receipt,
  UserCircle,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Button } from '@/components/ui/button';
import { useAuth, useLogout } from '@/hooks/useAuth';
import { cn } from '@/lib/utils';
import { communicationsService } from '@/services/communications.service';

export function StudentShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: user } = useAuth();
  const logout = useLogout();
  const notifQuery = useQuery({
    queryKey: ['notifications', 'header-count'],
    queryFn: () => communicationsService.listMyNotifications(1, 1),
    enabled: Boolean(user),
    refetchInterval: 60_000,
    retry: false,
  });
  const unreadCount = notifQuery.data?.data.unreadCount ?? 0;

  const handleLogout = async () => {
    await logout.mutateAsync();
    router.push('/login');
  };

  return (
    <AuthGuard loginPath="/login">
      <div className="min-h-screen bg-background">
        <header className="border-b bg-card print:hidden">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <GraduationCap className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-semibold leading-none">
                  {user?.fullName ?? 'Student Learning Portal'}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{user?.email}</p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm">
                <Link href="/">
                  <Home className="h-4 w-4" />
                  <span className="hidden sm:inline">Website</span>
                </Link>
              </Button>
              <Button
                asChild
                variant={pathname.startsWith('/student/notifications') ? 'default' : 'outline'}
                size="sm"
              >
                <Link href="/student/notifications" className="relative">
                  <Bell className="h-4 w-4" />
                  <span className="hidden sm:inline">Alerts</span>
                  {unreadCount > 0 ? (
                    <span className="ml-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-bold text-destructive-foreground">
                      {unreadCount > 99 ? '99+' : unreadCount}
                    </span>
                  ) : null}
                </Link>
              </Button>
              <Button
                asChild
                variant={pathname.startsWith('/student/profile') ? 'default' : 'outline'}
                size="sm"
              >
                <Link href="/student/profile">
                  <UserCircle className="h-4 w-4" />
                  <span className="hidden sm:inline">Profile</span>
                </Link>
              </Button>
              <Button
                asChild
                variant={pathname === '/student/security' ? 'default' : 'outline'}
                size="sm"
              >
                <Link href="/student/security">
                  <KeyRound className="h-4 w-4" />
                  <span className="hidden sm:inline">Security</span>
                </Link>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => void handleLogout()}
                disabled={logout.isPending}
                className={cn('text-muted-foreground hover:text-destructive')}
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Logout</span>
              </Button>
            </div>
          </div>

          <nav
            aria-label="Student Portal Navigation"
            className="border-t bg-muted/30"
          >
            <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-2 sm:px-6 lg:px-8">
              <Button
                asChild
                variant={pathname === '/student/dashboard' ? 'default' : 'ghost'}
                size="sm"
              >
                <Link href="/student/dashboard">
                  <LayoutDashboard className="h-4 w-4" />
                  <span>Overview</span>
                </Link>
              </Button>
              <Button
                asChild
                variant={pathname.startsWith('/student/courses') ? 'default' : 'ghost'}
                size="sm"
              >
                <Link href="/student/courses">
                  <BookOpen className="h-4 w-4" />
                  <span>My Courses</span>
                </Link>
              </Button>
              <Button
                asChild
                variant={pathname.startsWith('/student/exams') ? 'default' : 'ghost'}
                size="sm"
              >
                <Link href="/student/exams">
                  <ClipboardCheck className="h-4 w-4" />
                  <span>Exams &amp; Tests</span>
                </Link>
              </Button>
              <Button
                asChild
                variant={pathname.startsWith('/student/assignments') ? 'default' : 'ghost'}
                size="sm"
              >
                <Link href="/student/assignments">
                  <FileText className="h-4 w-4" />
                  <span>Assignments</span>
                </Link>
              </Button>
              <Button
                asChild
                variant={pathname.startsWith('/student/certificates') ? 'default' : 'ghost'}
                size="sm"
              >
                <Link href="/student/certificates">
                  <Award className="h-4 w-4" />
                  <span>Certificates</span>
                </Link>
              </Button>
              <Button
                asChild
                variant={pathname.startsWith('/student/orders') ? 'default' : 'ghost'}
                size="sm"
              >
                <Link href="/student/orders">
                  <Receipt className="h-4 w-4" />
                  <span>Orders</span>
                </Link>
              </Button>
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </AuthGuard>
  );
}
