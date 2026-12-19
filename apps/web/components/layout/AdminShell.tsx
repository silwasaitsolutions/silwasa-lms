'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { PERMISSIONS, ROLE_CODES } from '@lms/shared';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  ClipboardCheck,
  ClipboardList,
  CreditCard,
  FileQuestion,
  FileText,
  FolderTree,
  GraduationCap,
  History,
  Home,
  ImageIcon,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListChecks,
  ListTree,
  LogOut,
  Mail,
  PanelLeftClose,
  PanelLeftOpen,
  Receipt,
  Settings,
  Shield,
  ShieldCheck,
  Tag,
  Users,
} from 'lucide-react';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Button } from '@/components/ui/button';
import { useAuth, useLogout } from '@/hooks/useAuth';
import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { toggleAdminSidebar } from '@/store/uiSlice';
import { cn } from '@/lib/utils';

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const dispatch = useAppDispatch();
  const collapsed = useAppSelector((state) => state.ui.adminSidebarCollapsed);
  const { data: user } = useAuth();
  const logout = useLogout();

  const isSuperAdmin = Boolean(user?.roles.includes(ROLE_CODES.SUPER_ADMIN));
  const hasPerm = (perm: string) => isSuperAdmin || Boolean(user?.permissions.includes(perm));

  const handleLogout = async () => {
    await logout.mutateAsync();
    router.push('/admin/login');
  };

  const navItems = [
    { href: '/admin', label: 'Overview', icon: LayoutDashboard, visible: true },
    {
      href: '/admin/courses',
      label: 'Courses',
      icon: BookOpen,
      visible: hasPerm(PERMISSIONS.COURSES_MANAGE),
    },
    {
      href: '/admin/test-series',
      label: 'Test Series',
      icon: ListChecks,
      visible: hasPerm(PERMISSIONS.TEST_SERIES_MANAGE),
    },
    {
      href: '/admin/tests',
      label: 'Tests & Exams',
      icon: ClipboardCheck,
      visible: hasPerm(PERMISSIONS.EXAMS_MANAGE),
    },
    {
      href: '/admin/question-bank',
      label: 'Question Bank',
      icon: FileQuestion,
      visible: hasPerm(PERMISSIONS.QUESTION_BANK_MANAGE),
    },
    {
      href: '/admin/categories',
      label: 'Categories',
      icon: FolderTree,
      visible: hasPerm(PERMISSIONS.CATEGORIES_MANAGE),
    },
    {
      href: '/admin/subjects',
      label: 'Subjects & Topics',
      icon: Layers,
      visible: hasPerm(PERMISSIONS.CATEGORIES_MANAGE),
    },
    {
      href: '/admin/instructors',
      label: 'Instructors',
      icon: GraduationCap,
      visible: hasPerm(PERMISSIONS.COURSES_MANAGE),
    },
    {
      href: '/admin/assignments',
      label: 'Assignments',
      icon: ClipboardList,
      visible: hasPerm(PERMISSIONS.COURSES_MANAGE),
    },
    {
      href: '/admin/certificates',
      label: 'Certificates',
      icon: Award,
      visible: hasPerm(PERMISSIONS.CERTIFICATES_MANAGE),
    },
    {
      href: '/admin/reports',
      label: 'Reports & Analytics',
      icon: BarChart3,
      visible: hasPerm(PERMISSIONS.REPORTS_VIEW),
    },
    {
      href: '/admin/audit-logs',
      label: 'Audit Logs',
      icon: History,
      visible: hasPerm(PERMISSIONS.AUDIT_LOGS_VIEW),
    },
    {
      href: '/admin/orders',
      label: 'Orders & Refunds',
      icon: Receipt,
      visible: hasPerm(PERMISSIONS.ORDERS_MANAGE),
    },
    {
      href: '/admin/coupons',
      label: 'Coupons',
      icon: Tag,
      visible: hasPerm(PERMISSIONS.COUPONS_MANAGE),
    },
    {
      href: '/admin/payment-gateways',
      label: 'Payment Gateways',
      icon: CreditCard,
      visible: hasPerm(PERMISSIONS.PAYMENTS_MANAGE),
    },
    {
      href: '/admin/email',
      label: 'SMTP & Email',
      icon: Mail,
      visible: hasPerm(PERMISSIONS.EMAIL_MANAGE),
    },
    {
      href: '/admin/notifications',
      label: 'Notifications',
      icon: Bell,
      visible: hasPerm(PERMISSIONS.EMAIL_MANAGE),
    },
    {
      href: '/admin/pages',
      label: 'Pages & Builder',
      icon: FileText,
      visible: hasPerm(PERMISSIONS.CMS_PAGES_MANAGE),
    },
    {
      href: '/admin/menus',
      label: 'Menus & Navigation',
      icon: ListTree,
      visible: hasPerm(PERMISSIONS.CMS_MENUS_MANAGE),
    },
    {
      href: '/admin/media',
      label: 'Media Library',
      icon: ImageIcon,
      visible: hasPerm(PERMISSIONS.CMS_MEDIA_MANAGE),
    },
    {
      href: '/admin/settings',
      label: 'Website & SEO',
      icon: Settings,
      visible: hasPerm(PERMISSIONS.SETTINGS_MANAGE),
    },
    {
      href: '/admin/users',
      label: 'Users',
      icon: Users,
      visible: hasPerm(PERMISSIONS.USERS_ROLES_MANAGE),
    },
    {
      href: '/admin/roles',
      label: 'Roles & Permissions',
      icon: Shield,
      visible: hasPerm(PERMISSIONS.USERS_ROLES_MANAGE),
    },
    { href: '/admin/account', label: 'Account Security', icon: KeyRound, visible: true },
  ].filter((item) => item.visible);

  const segments = pathname.split('/').filter(Boolean);

  return (
    <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.DASHBOARD_VIEW]}>
      <div className="flex min-h-screen bg-background">
        <aside
          className={cn(
            'hidden border-r bg-card transition-all duration-200 md:flex md:flex-col',
            collapsed ? 'w-16' : 'w-64',
          )}
        >
          <div className="flex h-16 items-center justify-between border-b px-4">
            {!collapsed ? (
              <div className="flex items-center gap-2 font-semibold">
                <ShieldCheck className="h-5 w-5 text-primary" />
                <span>Admin Console</span>
              </div>
            ) : (
              <ShieldCheck className="mx-auto h-5 w-5 text-primary" />
            )}
            <button
              type="button"
              aria-label="Toggle admin sidebar"
              onClick={() => dispatch(toggleAdminSidebar())}
              className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
          </div>

          <nav className="flex-1 space-y-1 p-3" aria-label="Admin navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === '/admin' ? pathname === '/admin' : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    active
                      ? 'bg-primary/10 text-primary'
                      : 'text-muted-foreground hover:bg-muted hover:text-foreground',
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  {!collapsed ? <span>{item.label}</span> : null}
                </Link>
              );
            })}
            <Link
              href="/"
              className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-foreground"
            >
              <Home className="h-4 w-4 shrink-0" />
              {!collapsed ? <span>Public Website</span> : null}
            </Link>
          </nav>

          <div className="border-t p-3">
            {!collapsed && user ? (
              <div className="mb-2 px-1 text-xs">
                <p className="truncate font-medium text-foreground">{user.fullName}</p>
                <p className="truncate text-muted-foreground">{user.roles.join(', ')}</p>
              </div>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              className="w-full justify-start text-muted-foreground hover:text-destructive"
              onClick={() => void handleLogout()}
              disabled={logout.isPending}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              {!collapsed ? <span>Sign Out</span> : null}
            </Button>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-16 items-center justify-between border-b bg-card px-4 sm:px-6">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-semibold">Super Admin</span>
              <span className="hidden text-muted-foreground sm:inline">/</span>
              <span className="hidden text-xs text-muted-foreground sm:inline">
                {segments.slice(1).join(' / ') || 'overview'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Button asChild variant="outline" size="sm" className="md:hidden">
                <Link href="/admin/pages">Pages</Link>
              </Button>
              <Button asChild variant="outline" size="sm" className="md:hidden">
                <Link href="/admin/settings">Settings</Link>
              </Button>
              <Button asChild variant="outline" size="sm">
                <Link href="/">Public Site</Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                className="md:hidden"
                onClick={() => void handleLogout()}
              >
                Logout
              </Button>
            </div>
          </header>
          <main className="flex-1 p-4 sm:p-6">{children}</main>
        </div>
      </div>
    </AuthGuard>
  );
}
