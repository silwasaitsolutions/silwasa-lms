'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { PERMISSIONS, type MenuItemInput, type PublicMenu } from '@lms/shared';
import { ArrowDown, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  createAdminMenu,
  deleteAdminMenu,
  fetchAdminMenus,
  fetchAdminPages,
  updateAdminMenu,
} from '@/services/cms.service';

export default function AdminMenusPage() {
  const queryClient = useQueryClient();
  const [selectedMenuId, setSelectedMenuId] = useState<string | null>(null);
  const [items, setItems] = useState<MenuItemInput[]>([]);
  const [menuName, setMenuName] = useState('');
  const [menuLocation, setMenuLocation] = useState<'HEADER' | 'FOOTER' | 'SIDEBAR'>('HEADER');
  const [menuActive, setMenuActive] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Create menu form
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newLocation, setNewLocation] = useState<'HEADER' | 'FOOTER' | 'SIDEBAR'>('HEADER');

  // Add item form
  const [itemLabel, setItemLabel] = useState('');
  const [itemUrl, setItemUrl] = useState('');
  const [itemTarget, setItemTarget] = useState<'_self' | '_blank'>('_self');
  const [itemMega, setItemMega] = useState(false);

  const menusQuery = useQuery({
    queryKey: ['admin', 'menus'],
    queryFn: fetchAdminMenus,
  });

  const pagesQuery = useQuery({
    queryKey: ['admin', 'pages', 'all-for-menu'],
    queryFn: () => fetchAdminPages({ page: 1, limit: 100 }),
  });

  const selectedMenu: PublicMenu | null =
    menusQuery.data?.find((m) => m.id === selectedMenuId) ?? menusQuery.data?.[0] ?? null;

  useEffect(() => {
    if (!selectedMenu) return;
    setSelectedMenuId(selectedMenu.id);
    setMenuName(selectedMenu.name);
    setMenuLocation(selectedMenu.location);
    setMenuActive(selectedMenu.isActive ?? true);
    setItems(
      selectedMenu.items.map((item, idx) => ({
        label: item.label,
        url: item.url,
        target: item.target,
        isMegaMenu: item.isMegaMenu,
        displayOrder: idx,
        children: item.children.map((c, cIdx) => ({
          label: c.label,
          url: c.url,
          target: c.target,
          isMegaMenu: c.isMegaMenu,
          displayOrder: cIdx,
          children: [],
        })),
      })),
    );
  }, [selectedMenu]);

  const createMutation = useMutation({
    mutationFn: createAdminMenu,
    onSuccess: (created) => {
      setShowCreate(false);
      setNewName('');
      setNewSlug('');
      setSelectedMenuId(created.id);
      setFeedback({ type: 'success', text: 'Menu created.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'menus'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to create menu.',
      });
    },
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      if (!selectedMenu) throw new Error('No menu selected');
      return updateAdminMenu(selectedMenu.id, {
        name: menuName,
        location: menuLocation,
        isActive: menuActive,
        items: items.map((it, idx) => ({ ...it, displayOrder: idx })),
      });
    },
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Navigation menu saved.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'menus'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save menu.',
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: deleteAdminMenu,
    onSuccess: () => {
      setSelectedMenuId(null);
      setFeedback({ type: 'success', text: 'Menu deleted.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'menus'] });
    },
  });

  const moveItem = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const copy = [...items];
    const [moved] = copy.splice(from, 1);
    if (!moved) return;
    copy.splice(to, 0, moved);
    setItems(copy.map((it, idx) => ({ ...it, displayOrder: idx })));
  };

  const addChildItem = (parentIdx: number) => {
    const label = window.prompt('Sub-menu item label:');
    if (!label) return;
    const url = window.prompt('Sub-menu item URL (e.g. /courses):', '/');
    if (!url) return;

    setItems((prev) =>
      prev.map((it, idx) =>
        idx === parentIdx
          ? {
              ...it,
              children: [
                ...(it.children ?? []),
                {
                  label,
                  url,
                  target: '_self',
                  isMegaMenu: false,
                  displayOrder: (it.children ?? []).length,
                  children: [],
                },
              ],
            }
          : it,
      ),
    );
  };

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.CMS_MENUS_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">Menus &amp; Header/Footer</h1>
              <p className="text-sm text-muted-foreground">
                Build header, mega-menu, and footer navigation directly from the database.
              </p>
            </div>
            <Button onClick={() => setShowCreate((prev) => !prev)}>
              <Plus className="h-4 w-4" />
              {showCreate ? 'Close' : 'New Menu'}
            </Button>
          </div>

          {feedback ? (
            <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
              {feedback.text}
            </Alert>
          ) : null}

          {showCreate ? (
            <Card>
              <CardHeader>
                <CardTitle>Create Navigation Menu</CardTitle>
              </CardHeader>
              <CardContent>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createMutation.mutate({
                      name: newName,
                      slug: newSlug,
                      location: newLocation,
                      isActive: true,
                      items: [],
                    });
                  }}
                  className="grid gap-4 sm:grid-cols-4"
                >
                  <Input
                    placeholder="Menu Name"
                    value={newName}
                    onChange={(e) => {
                      setNewName(e.target.value);
                      setNewSlug(
                        e.target.value
                          .toLowerCase()
                          .trim()
                          .replace(/[^a-z0-9]+/g, '-'),
                      );
                    }}
                    required
                  />
                  <Input
                    placeholder="menu-slug"
                    value={newSlug}
                    onChange={(e) => setNewSlug(e.target.value)}
                    required
                  />
                  <select
                    value={newLocation}
                    onChange={(e) =>
                      setNewLocation(e.target.value as 'HEADER' | 'FOOTER' | 'SIDEBAR')
                    }
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                  >
                    <option value="HEADER">HEADER</option>
                    <option value="FOOTER">FOOTER</option>
                    <option value="SIDEBAR">SIDEBAR</option>
                  </select>
                  <Button type="submit" disabled={createMutation.isPending}>
                    Create Menu
                  </Button>
                </form>
              </CardContent>
            </Card>
          ) : null}

          {menusQuery.isLoading ? (
            <Skeleton className="h-72 w-full" />
          ) : (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-4">
                <Card>
                  <CardHeader>
                    <CardTitle>Menus</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {menusQuery.data?.map((menu) => (
                      <button
                        key={menu.id}
                        type="button"
                        onClick={() => setSelectedMenuId(menu.id)}
                        className={`flex w-full items-center justify-between rounded-lg border p-3 text-left text-sm ${
                          selectedMenu?.id === menu.id
                            ? 'border-primary bg-primary/5'
                            : 'hover:bg-muted/40'
                        }`}
                      >
                        <div>
                          <p className="font-medium">{menu.name}</p>
                          <p className="text-xs text-muted-foreground">{menu.slug}</p>
                        </div>
                        <Badge variant="outline">{menu.location}</Badge>
                      </button>
                    ))}
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Add Custom Link</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="space-y-1">
                      <Label>Label</Label>
                      <Input value={itemLabel} onChange={(e) => setItemLabel(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label>URL</Label>
                      <Input
                        value={itemUrl}
                        onChange={(e) => setItemUrl(e.target.value)}
                        placeholder="/courses"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={itemTarget}
                        onChange={(e) => setItemTarget(e.target.value as '_self' | '_blank')}
                        className="flex h-10 w-full rounded-md border border-input bg-background px-2 text-sm"
                      >
                        <option value="_self">Same Tab</option>
                        <option value="_blank">New Tab</option>
                      </select>
                      <label className="flex items-center gap-2 text-xs">
                        <input
                          type="checkbox"
                          checked={itemMega}
                          onChange={(e) => setItemMega(e.target.checked)}
                        />
                        <span>Mega Menu</span>
                      </label>
                    </div>
                    <Button
                      type="button"
                      className="w-full"
                      disabled={!itemLabel || !itemUrl}
                      onClick={() => {
                        setItems((prev) => [
                          ...prev,
                          {
                            label: itemLabel,
                            url: itemUrl,
                            target: itemTarget,
                            isMegaMenu: itemMega,
                            displayOrder: prev.length,
                            children: [],
                          },
                        ]);
                        setItemLabel('');
                        setItemUrl('');
                      }}
                    >
                      Add to Menu
                    </Button>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle>Quick Add CMS Page</CardTitle>
                  </CardHeader>
                  <CardContent className="flex flex-wrap gap-2">
                    {pagesQuery.data?.pages.map((p) => (
                      <Button
                        key={p.id}
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setItems((prev) => [
                            ...prev,
                            {
                              label: p.title,
                              url: p.isHomepage ? '/' : `/${p.slug}`,
                              target: '_self',
                              isMegaMenu: false,
                              displayOrder: prev.length,
                              children: [],
                            },
                          ])
                        }
                      >
                        <Plus className="h-3 w-3" />
                        {p.title}
                      </Button>
                    ))}
                  </CardContent>
                </Card>
              </div>

              <div className="lg:col-span-8">
                {selectedMenu ? (
                  <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0">
                      <div>
                        <CardTitle>Edit Menu: {selectedMenu.name}</CardTitle>
                        <CardDescription>
                          Reorder top-level items, add nested dropdown children, and save.
                        </CardDescription>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          className="text-destructive"
                          onClick={() => deleteMutation.mutate(selectedMenu.id)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                        <Button
                          size="sm"
                          onClick={() => saveMutation.mutate()}
                          disabled={saveMutation.isPending}
                        >
                          <Save className="h-4 w-4" />
                          Save Menu
                        </Button>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div className="space-y-1">
                          <Label>Menu Name</Label>
                          <Input
                            value={menuName}
                            onChange={(e) => setMenuName(e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label>Position</Label>
                          <select
                            value={menuLocation}
                            onChange={(e) =>
                              setMenuLocation(e.target.value as 'HEADER' | 'FOOTER' | 'SIDEBAR')
                            }
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                          >
                            <option value="HEADER">HEADER</option>
                            <option value="FOOTER">FOOTER</option>
                            <option value="SIDEBAR">SIDEBAR</option>
                          </select>
                        </div>
                        <label className="flex items-center gap-2 pt-6 text-sm">
                          <input
                            type="checkbox"
                            checked={menuActive}
                            onChange={(e) => setMenuActive(e.target.checked)}
                          />
                          <span>Active Menu</span>
                        </label>
                      </div>

                      <div className="space-y-2 border-t pt-4">
                        {items.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No items in this menu yet.
                          </p>
                        ) : (
                          items.map((item, idx) => (
                            <div key={`${item.label}-${idx}`} className="rounded-lg border p-3">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex flex-wrap items-center gap-2">
                                  <Input
                                    value={item.label}
                                    onChange={(e) =>
                                      setItems((prev) =>
                                        prev.map((it, i) =>
                                          i === idx ? { ...it, label: e.target.value } : it,
                                        ),
                                      )
                                    }
                                    className="h-8 w-36"
                                  />
                                  <Input
                                    value={item.url}
                                    onChange={(e) =>
                                      setItems((prev) =>
                                        prev.map((it, i) =>
                                          i === idx ? { ...it, url: e.target.value } : it,
                                        ),
                                      )
                                    }
                                    className="h-8 w-44"
                                  />
                                  {item.isMegaMenu ? <Badge variant="secondary">Mega</Badge> : null}
                                </div>

                                <div className="flex items-center gap-1">
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="outline"
                                    onClick={() => addChildItem(idx)}
                                  >
                                    + Sub-item
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={idx === 0}
                                    onClick={() => moveItem(idx, idx - 1)}
                                  >
                                    <ArrowUp className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    disabled={idx === items.length - 1}
                                    onClick={() => moveItem(idx, idx + 1)}
                                  >
                                    <ArrowDown className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    type="button"
                                    size="sm"
                                    variant="ghost"
                                    className="text-destructive"
                                    onClick={() =>
                                      setItems((prev) => prev.filter((_, i) => i !== idx))
                                    }
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>

                              {item.children && item.children.length > 0 ? (
                                <div className="mt-2 space-y-1 border-l-2 pl-4">
                                  {item.children.map((child, cIdx) => (
                                    <div
                                      key={`${child.label}-${cIdx}`}
                                      className="flex items-center justify-between rounded bg-muted/40 px-2 py-1 text-xs"
                                    >
                                      <span>
                                        {child.label} ({child.url})
                                      </span>
                                      <button
                                        type="button"
                                        className="text-destructive hover:underline"
                                        onClick={() =>
                                          setItems((prev) =>
                                            prev.map((it, i) =>
                                              i === idx
                                                ? {
                                                    ...it,
                                                    children: (it.children ?? []).filter(
                                                      (_, ci) => ci !== cIdx,
                                                    ),
                                                  }
                                                : it,
                                            ),
                                          )
                                        }
                                      >
                                        Remove
                                      </button>
                                    </div>
                                  ))}
                                </div>
                              ) : null}
                            </div>
                          ))
                        )}
                      </div>
                    </CardContent>
                  </Card>
                ) : null}
              </div>
            </div>
          )}
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
