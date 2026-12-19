'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PERMISSIONS,
  type PageBlockType,
  type PageSectionBlock,
  type PublishStatusType,
} from '@lms/shared';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Eye,
  GripVertical,
  Monitor,
  Plus,
  Save,
  Smartphone,
  Tablet,
  Trash2,
} from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { PageBlockRenderer } from '@/components/blocks/PageBlockRenderer';
import { RichTextEditor } from '@/components/cms/RichTextEditor';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { fetchAdminPageById, setHomepage, updateAdminPage } from '@/services/cms.service';

const BLOCK_TEMPLATES: Array<{
  type: PageBlockType;
  label: string;
  defaultConfig: Record<string, unknown>;
}> = [
  {
    type: 'hero',
    label: 'Hero Section',
    defaultConfig: {
      eyebrow: 'Announcement',
      headline: 'Master Your Exams with Structured Learning',
      subheadline: 'Courses, practice tests, and real-time performance analytics.',
      primaryCtaLabel: 'Get Started',
      primaryCtaUrl: '/register',
      secondaryCtaLabel: 'Sign In',
      secondaryCtaUrl: '/login',
    },
  },
  {
    type: 'heading',
    label: 'Heading',
    defaultConfig: { text: 'Section Heading', subtitle: 'Supporting subtitle text' },
  },
  {
    type: 'rich_text',
    label: 'Rich Text (Tiptap)',
    defaultConfig: { html: '<p>Write formatted educational content here.</p>' },
  },
  {
    type: 'image',
    label: 'Image',
    defaultConfig: { url: '', alt: 'Descriptive alt text', caption: '' },
  },
  {
    type: 'gallery',
    label: 'Image Gallery',
    defaultConfig: { items: [{ url: '', alt: 'Gallery image 1' }] },
  },
  {
    type: 'video',
    label: 'Video Embed',
    defaultConfig: { url: '' },
  },
  {
    type: 'buttons',
    label: 'Buttons Group',
    defaultConfig: {
      items: [{ label: 'Learn More', url: '/about-us', variant: 'default' }],
    },
  },
  {
    type: 'features',
    label: 'Features Grid',
    defaultConfig: {
      heading: 'Key Features',
      items: [
        { title: 'Structured Curriculum', description: 'Modules, lessons, and PDFs.' },
        { title: 'Timed Mock Tests', description: 'Server-authoritative exam timer.' },
        { title: 'Instant Analytics', description: 'Detailed topic-wise insights.' },
      ],
    },
  },
  {
    type: 'statistics',
    label: 'Statistics Row',
    defaultConfig: {
      items: [
        { label: 'Students', value: '10,000+' },
        { label: 'Mock Tests', value: '250+' },
      ],
    },
  },
  {
    type: 'testimonials',
    label: 'Testimonials',
    defaultConfig: {
      heading: 'Student Stories',
      items: [{ quote: 'Great mock tests!', author: 'Ananya R.', role: 'Top Scorer' }],
    },
  },
  {
    type: 'course_listings',
    label: 'Course Listings',
    defaultConfig: { heading: 'Featured Courses', description: 'Explore published courses.' },
  },
  {
    type: 'test_series_listings',
    label: 'Test Series Listings',
    defaultConfig: { heading: 'Featured Test Series', description: 'Practice online mock exams.' },
  },
  {
    type: 'pricing_tables',
    label: 'Pricing Tables',
    defaultConfig: {
      heading: 'Transparent Plans',
      plans: [
        { name: 'Starter', description: 'Free resources', price: '₹0', ctaLabel: 'Register', ctaUrl: '/register' },
      ],
    },
  },
  {
    type: 'faq',
    label: 'FAQ Accordion',
    defaultConfig: {
      heading: 'Frequently Asked Questions',
      items: [{ question: 'How do I enroll?', answer: 'Register and verify your email.' }],
    },
  },
  {
    type: 'contact_form',
    label: 'Contact Form',
    defaultConfig: { heading: 'Contact Us', description: 'Send us your inquiry.' },
  },
  {
    type: 'cta',
    label: 'Call to Action',
    defaultConfig: {
      headline: 'Start Learning Today',
      description: 'Create your student account in seconds.',
      buttonLabel: 'Register Now',
      buttonUrl: '/register',
    },
  },
  {
    type: 'custom_html',
    label: 'Custom HTML (Sanitized)',
    defaultConfig: { html: '<div>Custom HTML snippet</div>' },
  },
];

export default function AdminPageBuilderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();

  const pageQuery = useQuery({
    queryKey: ['admin', 'page', id],
    queryFn: () => fetchAdminPageById(id),
  });

  const [tab, setTab] = useState<'builder' | 'seo' | 'preview'>('builder');
  const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  // Page state
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [status, setStatus] = useState<PublishStatusType>('DRAFT');
  const [scheduledAt, setScheduledAt] = useState('');
  const [sections, setSections] = useState<PageSectionBlock[]>([]);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [jsonFallbackText, setJsonFallbackText] = useState('');

  // SEO + CSS state
  const [seoTitle, setSeoTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [metaKeywords, setMetaKeywords] = useState('');
  const [canonicalUrl, setCanonicalUrl] = useState('');
  const [ogTitle, setOgTitle] = useState('');
  const [ogDescription, setOgDescription] = useState('');
  const [ogImage, setOgImage] = useState('');
  const [robotsIndex, setRobotsIndex] = useState(true);
  const [robotsFollow, setRobotsFollow] = useState(true);
  const [customCss, setCustomCss] = useState('');

  useEffect(() => {
    const p = pageQuery.data;
    if (!p) return;
    setTitle(p.title);
    setSlug(p.slug);
    setStatus(p.status);
    setScheduledAt(p.scheduledAt ? p.scheduledAt.slice(0, 16) : '');
    setSections(p.sections);
    setSelectedSectionId((prev) => prev ?? p.sections[0]?.id ?? null);
    setSeoTitle(p.seoTitle ?? '');
    setMetaDescription(p.metaDescription ?? '');
    setMetaKeywords(p.metaKeywords ?? '');
    setCanonicalUrl(p.canonicalUrl ?? '');
    setOgTitle(p.ogTitle ?? '');
    setOgDescription(p.ogDescription ?? '');
    setOgImage(p.ogImage ?? '');
    setRobotsIndex(p.robotsIndex);
    setRobotsFollow(p.robotsFollow);
    setCustomCss(p.customCss ?? '');
  }, [pageQuery.data]);

  const selectedSection = sections.find((s) => s.id === selectedSectionId) ?? null;

  useEffect(() => {
    if (selectedSection) {
      setJsonFallbackText(JSON.stringify(selectedSection.config, null, 2));
    }
  }, [selectedSection?.id, selectedSection]);

  const saveMutation = useMutation({
    mutationFn: () =>
      updateAdminPage(id, {
        title,
        slug,
        status,
        scheduledAt: scheduledAt ? new Date(scheduledAt).toISOString() : null,
        seoTitle: seoTitle || null,
        metaDescription: metaDescription || null,
        metaKeywords: metaKeywords || null,
        canonicalUrl: canonicalUrl || null,
        ogTitle: ogTitle || null,
        ogDescription: ogDescription || null,
        ogImage: ogImage || null,
        robotsIndex,
        robotsFollow,
        customCss: customCss || null,
        sections: sections.map((s, idx) => ({ ...s, displayOrder: idx })),
      }),
    onSuccess: (updated) => {
      setFeedback({ type: 'success', text: 'Page saved and sanitized successfully.' });
      setSections(updated.sections);
      void queryClient.invalidateQueries({ queryKey: ['admin', 'page', id] });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'pages'] });
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save page.',
      });
    },
  });

  const homepageMutation = useMutation({
    mutationFn: () => setHomepage(id),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Page is now set as the website homepage.' });
      void queryClient.invalidateQueries({ queryKey: ['admin', 'page', id] });
    },
  });

  const addSection = (template: (typeof BLOCK_TEMPLATES)[number]) => {
    const newBlock: PageSectionBlock = {
      id: `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: template.type,
      title: template.label,
      isEnabled: true,
      displayOrder: sections.length,
      config: structuredClone(template.defaultConfig),
    };
    setSections((prev) => [...prev, newBlock]);
    setSelectedSectionId(newBlock.id);
  };

  const moveSection = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= sections.length) return;
    const copy = [...sections];
    const [moved] = copy.splice(fromIdx, 1);
    if (!moved) return;
    copy.splice(toIdx, 0, moved);
    setSections(copy.map((s, idx) => ({ ...s, displayOrder: idx })));
  };

  const updateSelectedConfig = (patch: Record<string, unknown>) => {
    if (!selectedSection) return;
    setSections((prev) =>
      prev.map((s) =>
        s.id === selectedSection.id ? { ...s, config: { ...s.config, ...patch } } : s,
      ),
    );
  };

  const updateSelectedMeta = (patch: Partial<PageSectionBlock>) => {
    if (!selectedSection) return;
    setSections((prev) =>
      prev.map((s) => (s.id === selectedSection.id ? { ...s, ...patch } : s)),
    );
  };

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.CMS_PAGES_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/pages">
                  <ArrowLeft className="h-4 w-4" />
                  All Pages
                </Link>
              </Button>
              <div>
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                  Page Builder: {title || 'Loading...'}
                </h1>
                <p className="text-xs text-muted-foreground">/{slug}</p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {pageQuery.data?.isHomepage ? (
                <Badge variant="default">Active Homepage</Badge>
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => homepageMutation.mutate()}
                  disabled={homepageMutation.isPending}
                >
                  Set as Homepage
                </Button>
              )}
              <Button
                size="sm"
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending}
              >
                <Save className="h-4 w-4" />
                {saveMutation.isPending ? 'Saving...' : 'Save Page'}
              </Button>
            </div>
          </div>

          {feedback ? (
            <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
              {feedback.text}
            </Alert>
          ) : null}

          {pageQuery.isLoading ? (
            <Skeleton className="h-96 w-full" />
          ) : (
            <>
              <Card>
                <CardContent className="grid gap-4 pt-6 sm:grid-cols-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="pb-title">Page Title</Label>
                    <Input
                      id="pb-title"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pb-slug">Slug</Label>
                    <Input id="pb-slug" value={slug} onChange={(e) => setSlug(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pb-status">Status</Label>
                    <select
                      id="pb-status"
                      value={status}
                      onChange={(e) => setStatus(e.target.value as PublishStatusType)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                    >
                      <option value="DRAFT">DRAFT</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="SCHEDULED">SCHEDULED</option>
                      <option value="ARCHIVED">ARCHIVED</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="pb-schedule">Schedule Publish (Optional)</Label>
                    <Input
                      id="pb-schedule"
                      type="datetime-local"
                      value={scheduledAt}
                      onChange={(e) => setScheduledAt(e.target.value)}
                    />
                  </div>
                </CardContent>
              </Card>

              <div className="flex flex-wrap gap-2 border-b pb-3">
                <Button
                  size="sm"
                  variant={tab === 'builder' ? 'default' : 'outline'}
                  onClick={() => setTab('builder')}
                >
                  Sections &amp; Blocks ({sections.length})
                </Button>
                <Button
                  size="sm"
                  variant={tab === 'seo' ? 'default' : 'outline'}
                  onClick={() => setTab('seo')}
                >
                  SEO &amp; Custom CSS
                </Button>
                <Button
                  size="sm"
                  variant={tab === 'preview' ? 'default' : 'outline'}
                  onClick={() => setTab('preview')}
                >
                  <Eye className="h-4 w-4" />
                  Responsive Preview
                </Button>
              </div>

              {tab === 'builder' ? (
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-5">
                    <Card>
                      <CardHeader>
                        <CardTitle>Sections (Drag to Reorder)</CardTitle>
                        <CardDescription>
                          Select a section to edit its content or toggle visibility.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-2">
                        {sections.length === 0 ? (
                          <p className="text-sm text-muted-foreground">
                            No sections yet. Add a block below.
                          </p>
                        ) : (
                          sections.map((sec, idx) => (
                            <div
                              key={sec.id}
                              draggable
                              onDragStart={() => setDragIndex(idx)}
                              onDragOver={(e) => e.preventDefault()}
                              onDrop={() => {
                                if (dragIndex !== null && dragIndex !== idx) {
                                  moveSection(dragIndex, idx);
                                }
                                setDragIndex(null);
                              }}
                              onClick={() => setSelectedSectionId(sec.id)}
                              className={`flex cursor-pointer items-center justify-between rounded-lg border p-2.5 text-sm ${
                                selectedSectionId === sec.id
                                  ? 'border-primary bg-primary/5'
                                  : 'hover:bg-muted/40'
                              }`}
                            >
                              <div className="flex min-w-0 items-center gap-2">
                                <GripVertical className="h-4 w-4 shrink-0 text-muted-foreground" />
                                <div className="min-w-0">
                                  <p className="truncate font-medium">
                                    {sec.title || sec.type}
                                  </p>
                                  <p className="text-xs text-muted-foreground">{sec.type}</p>
                                </div>
                              </div>
                              <div className="flex items-center gap-1">
                                <input
                                  type="checkbox"
                                  aria-label={`Enable ${sec.title || sec.type}`}
                                  checked={sec.isEnabled}
                                  onClick={(e) => e.stopPropagation()}
                                  onChange={(e) =>
                                    setSections((prev) =>
                                      prev.map((item) =>
                                        item.id === sec.id
                                          ? { ...item, isEnabled: e.target.checked }
                                          : item,
                                      ),
                                    )
                                  }
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveSection(idx, idx - 1);
                                  }}
                                  disabled={idx === 0}
                                >
                                  <ArrowUp className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    moveSection(idx, idx + 1);
                                  }}
                                  disabled={idx === sections.length - 1}
                                >
                                  <ArrowDown className="h-3.5 w-3.5" />
                                </Button>
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="ghost"
                                  className="text-destructive"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSections((prev) => prev.filter((item) => item.id !== sec.id));
                                    if (selectedSectionId === sec.id) {
                                      setSelectedSectionId(null);
                                    }
                                  }}
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </Button>
                              </div>
                            </div>
                          ))
                        )}
                      </CardContent>
                    </Card>

                    <Card>
                      <CardHeader>
                        <CardTitle>Add Content Block</CardTitle>
                      </CardHeader>
                      <CardContent className="flex flex-wrap gap-2">
                        {BLOCK_TEMPLATES.map((tpl) => (
                          <Button
                            key={tpl.type}
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => addSection(tpl)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                            {tpl.label}
                          </Button>
                        ))}
                      </CardContent>
                    </Card>
                  </div>

                  <div className="lg:col-span-7">
                    <Card>
                      <CardHeader>
                        <CardTitle>
                          {selectedSection
                            ? `Edit Block: ${selectedSection.type}`
                            : 'Select a Section'}
                        </CardTitle>
                      </CardHeader>
                      <CardContent>
                        {!selectedSection ? (
                          <p className="text-sm text-muted-foreground">
                            Click any section on the left or add a new block to edit its content.
                          </p>
                        ) : (
                          <div className="space-y-4">
                            <div className="space-y-1.5">
                              <Label>Section Label</Label>
                              <Input
                                value={selectedSection.title ?? ''}
                                onChange={(e) => updateSelectedMeta({ title: e.target.value })}
                              />
                            </div>

                            {selectedSection.type === 'rich_text' ? (
                              <div className="space-y-1.5">
                                <Label>Rich Text Content</Label>
                                <RichTextEditor
                                  value={
                                    typeof selectedSection.config.html === 'string'
                                      ? selectedSection.config.html
                                      : ''
                                  }
                                  onChange={(html) => updateSelectedConfig({ html })}
                                />
                              </div>
                            ) : selectedSection.type === 'hero' ? (
                              <div className="grid gap-3 sm:grid-cols-2">
                                <div className="space-y-1.5 sm:col-span-2">
                                  <Label>Eyebrow Badge</Label>
                                  <Input
                                    value={String(selectedSection.config.eyebrow ?? '')}
                                    onChange={(e) =>
                                      updateSelectedConfig({ eyebrow: e.target.value })
                                    }
                                  />
                                </div>
                                <div className="space-y-1.5 sm:col-span-2">
                                  <Label>Headline</Label>
                                  <Input
                                    value={String(selectedSection.config.headline ?? '')}
                                    onChange={(e) =>
                                      updateSelectedConfig({ headline: e.target.value })
                                    }
                                  />
                                </div>
                                <div className="space-y-1.5 sm:col-span-2">
                                  <Label>Subheadline</Label>
                                  <Input
                                    value={String(selectedSection.config.subheadline ?? '')}
                                    onChange={(e) =>
                                      updateSelectedConfig({ subheadline: e.target.value })
                                    }
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <Label>Primary Button Label</Label>
                                  <Input
                                    value={String(selectedSection.config.primaryCtaLabel ?? '')}
                                    onChange={(e) =>
                                      updateSelectedConfig({ primaryCtaLabel: e.target.value })
                                    }
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <Label>Primary Button URL</Label>
                                  <Input
                                    value={String(selectedSection.config.primaryCtaUrl ?? '')}
                                    onChange={(e) =>
                                      updateSelectedConfig({ primaryCtaUrl: e.target.value })
                                    }
                                  />
                                </div>
                              </div>
                            ) : selectedSection.type === 'image' ? (
                              <div className="space-y-3">
                                <div className="space-y-1.5">
                                  <Label>Image URL (from Media Library or CDN)</Label>
                                  <Input
                                    value={String(selectedSection.config.url ?? '')}
                                    onChange={(e) => updateSelectedConfig({ url: e.target.value })}
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <Label>Alt Text</Label>
                                  <Input
                                    value={String(selectedSection.config.alt ?? '')}
                                    onChange={(e) => updateSelectedConfig({ alt: e.target.value })}
                                  />
                                </div>
                                <div className="space-y-1.5">
                                  <Label>Caption</Label>
                                  <Input
                                    value={String(selectedSection.config.caption ?? '')}
                                    onChange={(e) =>
                                      updateSelectedConfig({ caption: e.target.value })
                                    }
                                  />
                                </div>
                              </div>
                            ) : null}

                            <div className="space-y-1.5 border-t pt-4">
                              <Label>Block Structured JSON Configuration</Label>
                              <textarea
                                rows={10}
                                value={jsonFallbackText}
                                onChange={(e) => {
                                  const next = e.target.value;
                                  setJsonFallbackText(next);
                                  try {
                                    const parsed = JSON.parse(next) as Record<string, unknown>;
                                    if (typeof parsed === 'object' && parsed !== null) {
                                      setSections((prev) =>
                                        prev.map((s) =>
                                          s.id === selectedSection.id
                                            ? { ...s, config: parsed }
                                            : s,
                                        ),
                                      );
                                    }
                                  } catch {
                                    // Wait for valid JSON while typing
                                  }
                                }}
                                className="w-full rounded-md border border-input bg-background p-3 font-mono text-xs"
                              />
                            </div>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </div>
              ) : null}

              {tab === 'seo' ? (
                <Card>
                  <CardHeader>
                    <CardTitle>SEO Metadata &amp; Custom CSS</CardTitle>
                    <CardDescription>
                      Configure search engine metadata, Open Graph tags, robots rules, and optional
                      custom CSS (scripts are stripped automatically).
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label>SEO Title</Label>
                      <Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Canonical URL</Label>
                      <Input
                        value={canonicalUrl}
                        onChange={(e) => setCanonicalUrl(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Meta Description</Label>
                      <Input
                        value={metaDescription}
                        onChange={(e) => setMetaDescription(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Meta Keywords</Label>
                      <Input
                        value={metaKeywords}
                        onChange={(e) => setMetaKeywords(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Open Graph Title</Label>
                      <Input value={ogTitle} onChange={(e) => setOgTitle(e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Open Graph Image URL</Label>
                      <Input value={ogImage} onChange={(e) => setOgImage(e.target.value)} />
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Open Graph Description</Label>
                      <Input
                        value={ogDescription}
                        onChange={(e) => setOgDescription(e.target.value)}
                      />
                    </div>
                    <div className="flex items-center gap-6 sm:col-span-2">
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={robotsIndex}
                          onChange={(e) => setRobotsIndex(e.target.checked)}
                        />
                        <span>Allow search indexing (index)</span>
                      </label>
                      <label className="flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={robotsFollow}
                          onChange={(e) => setRobotsFollow(e.target.checked)}
                        />
                        <span>Follow links (follow)</span>
                      </label>
                    </div>
                    <div className="space-y-1.5 sm:col-span-2">
                      <Label>Custom CSS (Authorized Admins Only)</Label>
                      <textarea
                        rows={5}
                        value={customCss}
                        onChange={(e) => setCustomCss(e.target.value)}
                        className="w-full rounded-md border border-input bg-background p-3 font-mono text-xs"
                        placeholder=".custom-banner { border-radius: 1rem; }"
                      />
                    </div>
                  </CardContent>
                </Card>
              ) : null}

              {tab === 'preview' ? (
                <Card>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0">
                    <div>
                      <CardTitle>Viewport Preview</CardTitle>
                      <CardDescription>
                        Inspect responsive block rendering before publishing.
                      </CardDescription>
                    </div>
                    <div className="flex gap-1.5">
                      <Button
                        size="sm"
                        variant={viewport === 'desktop' ? 'default' : 'outline'}
                        onClick={() => setViewport('desktop')}
                      >
                        <Monitor className="h-4 w-4" />
                        Desktop
                      </Button>
                      <Button
                        size="sm"
                        variant={viewport === 'tablet' ? 'default' : 'outline'}
                        onClick={() => setViewport('tablet')}
                      >
                        <Tablet className="h-4 w-4" />
                        Tablet
                      </Button>
                      <Button
                        size="sm"
                        variant={viewport === 'mobile' ? 'default' : 'outline'}
                        onClick={() => setViewport('mobile')}
                      >
                        <Smartphone className="h-4 w-4" />
                        Mobile
                      </Button>
                    </div>
                  </CardHeader>
                  <CardContent className="flex justify-center bg-muted/30 p-6">
                    <div
                      className="w-full rounded-xl border bg-background p-4 shadow-sm transition-all"
                      style={{
                        maxWidth:
                          viewport === 'desktop'
                            ? '100%'
                            : viewport === 'tablet'
                              ? '768px'
                              : '375px',
                      }}
                    >
                      <PageBlockRenderer sections={sections} />
                    </div>
                  </CardContent>
                </Card>
              ) : null}
            </>
          )}
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
