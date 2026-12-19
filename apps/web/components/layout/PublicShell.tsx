'use client';

import Link from 'next/link';
import type { PublicMenuItem, PublicSiteConfig } from '@lms/shared';
import { BookOpen, ChevronDown, LogIn, Menu, ShieldCheck, UserPlus, UserRound, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { useAppDispatch, useAppSelector } from '@/hooks/useStore';
import { setMobileNavOpen } from '@/store/uiSlice';

function DesktopNavItem({ item }: { item: PublicMenuItem }) {
  if (!item.children || item.children.length === 0) {
    return (
      <Link
        href={item.url}
        target={item.target}
        className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        {item.label}
      </Link>
    );
  }

  return (
    <div className="group relative">
      <Link
        href={item.url}
        target={item.target}
        className="inline-flex items-center gap-1 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <span>{item.label}</span>
        <ChevronDown className="h-3.5 w-3.5" />
      </Link>
      <div
        className={`invisible absolute left-0 top-full z-50 pt-2 opacity-0 transition-all group-hover:visible group-hover:opacity-100 ${
          item.isMegaMenu ? 'w-80' : 'w-52'
        }`}
      >
        <div
          className={`rounded-lg border bg-card p-2 shadow-lg ${
            item.isMegaMenu ? 'grid grid-cols-2 gap-1' : 'space-y-1'
          }`}
        >
          {item.children.map((child) => (
            <Link
              key={child.id}
              href={child.url}
              target={child.target}
              className="block rounded-md px-3 py-2 text-sm text-foreground hover:bg-muted"
            >
              {child.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

export function PublicShell({
  config,
  children,
}: {
  config: PublicSiteConfig | null;
  children: React.ReactNode;
}) {
  const dispatch = useAppDispatch();
  const mobileNavOpen = useAppSelector((state) => state.ui.mobileNavOpen);
  const { data: currentUser } = useAuth();

  const siteName = config?.general.siteName ?? 'LMS Platform';
  const tagline = config?.general.tagline ?? 'Online Courses & Examination Portal';
  const logoUrl = config?.general.logoUrl ?? null;
  const footerCopyright = config?.appearance.footerCopyright ?? 'All rights reserved.';
  const headerItems = config?.menus.header?.items ?? [];
  const footerItems = config?.menus.footer?.items ?? [];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="sticky top-0 z-40 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5 font-semibold text-foreground">
            {logoUrl ? (
              <img src={logoUrl} alt={siteName} className="h-9 w-9 rounded-lg object-contain" />
            ) : (
              <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <BookOpen className="h-5 w-5" />
              </span>
            )}
            <span className="text-base tracking-tight sm:text-lg">{siteName}</span>
          </Link>

          <nav className="hidden items-center gap-6 md:flex" aria-label="Primary navigation">
            {headerItems.map((item) => (
              <DesktopNavItem key={item.id} item={item} />
            ))}
          </nav>

          <div className="hidden items-center gap-2 md:flex">
            {currentUser ? (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link href="/student/dashboard">
                    <UserRound className="h-4 w-4" />
                    {currentUser.fullName}
                  </Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/admin">
                    <ShieldCheck className="h-4 w-4" />
                    Admin
                  </Link>
                </Button>
              </>
            ) : (
              <>
                <Button asChild variant="outline" size="sm">
                  <Link href="/login">
                    <LogIn className="h-4 w-4" />
                    Login
                  </Link>
                </Button>
                <Button asChild size="sm">
                  <Link href="/register">
                    <UserPlus className="h-4 w-4" />
                    Register
                  </Link>
                </Button>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            className="inline-flex items-center justify-center rounded-md border p-2 text-foreground md:hidden"
            onClick={() => dispatch(setMobileNavOpen(!mobileNavOpen))}
          >
            {mobileNavOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileNavOpen ? (
          <div className="border-t bg-card px-4 py-4 md:hidden">
            <nav className="flex flex-col space-y-3">
              {headerItems.map((item) => (
                <div key={item.id} className="space-y-1">
                  <Link
                    href={item.url}
                    onClick={() => dispatch(setMobileNavOpen(false))}
                    className="block text-sm font-medium text-foreground"
                  >
                    {item.label}
                  </Link>
                  {item.children.map((child) => (
                    <Link
                      key={child.id}
                      href={child.url}
                      onClick={() => dispatch(setMobileNavOpen(false))}
                      className="block pl-4 text-xs text-muted-foreground"
                    >
                      {child.label}
                    </Link>
                  ))}
                </div>
              ))}
              <div className="flex gap-2 pt-2">
                <Button asChild variant="outline" size="sm" className="flex-1">
                  <Link href={currentUser ? '/student/dashboard' : '/login'}>
                    {currentUser ? 'Dashboard' : 'Login'}
                  </Link>
                </Button>
                <Button asChild size="sm" className="flex-1">
                  <Link href={currentUser ? '/admin' : '/register'}>
                    {currentUser ? 'Admin' : 'Register'}
                  </Link>
                </Button>
              </div>
            </nav>
          </div>
        ) : null}
      </header>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>

      <footer className="border-t bg-card">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div>
            <p className="font-semibold text-foreground">{siteName}</p>
            <p className="text-sm text-muted-foreground">{tagline}</p>
            <p className="mt-1 text-xs text-muted-foreground">{footerCopyright}</p>
          </div>
          <div className="flex flex-wrap gap-4">
            {footerItems.map((item) => (
              <Link
                key={item.id}
                href={item.url}
                target={item.target}
                className="text-sm text-muted-foreground hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      </footer>
    </div>
  );
}
