'use client';

import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PERMISSIONS,
  type DifficultyLevelKind,
  type LessonTypeKind,
  type PricingTypeKind,
  type PublishStatusType,
  type VideoProviderKind,
} from '@lms/shared';
import { ArrowDown, ArrowLeft, ArrowUp, Plus, Save, Trash2 } from 'lucide-react';
import { AdminShell } from '@/components/layout/AdminShell';
import { AuthGuard } from '@/components/auth/AuthGuard';
import { RichTextEditor } from '@/components/cms/RichTextEditor';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  addLessonResource,
  createCourseLesson,
  createCourseModule,
  deleteCourseLesson,
  deleteCourseModule,
  deleteLessonResource,
  fetchAdminCategories,
  fetchAdminCourseById,
  fetchAdminInstructors,
  reorderCourseModules,
  updateAdminCourse,
  updateCourseLesson,
} from '@/services/courses.service';

export default function AdminCourseEditorPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'details' | 'pricing' | 'curriculum'>('details');
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );

  const courseQuery = useQuery({
    queryKey: ['admin', 'course', id],
    queryFn: () => fetchAdminCourseById(id),
  });
  const categoriesQuery = useQuery({
    queryKey: ['admin', 'categories', 'COURSE'],
    queryFn: () => fetchAdminCategories('COURSE'),
  });
  const instructorsQuery = useQuery({
    queryKey: ['admin', 'instructors'],
    queryFn: fetchAdminInstructors,
  });

  // Course details state
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [status, setStatus] = useState<PublishStatusType>('DRAFT');
  const [shortDescription, setShortDescription] = useState('');
  const [fullDescription, setFullDescription] = useState('');
  const [thumbnailUrl, setThumbnailUrl] = useState('');
  const [featuredImageUrl, setFeaturedImageUrl] = useState('');
  const [previewVideoUrl, setPreviewVideoUrl] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [subcategoryId, setSubcategoryId] = useState('');
  const [instructorId, setInstructorId] = useState('');
  const [classGrade, setClassGrade] = useState('');
  const [academicSession, setAcademicSession] = useState('');
  const [language, setLanguage] = useState('English');
  const [difficulty, setDifficulty] = useState<DifficultyLevelKind>('ALL_LEVELS');
  const [durationText, setDurationText] = useState('');
  const [outcomesText, setOutcomesText] = useState('');
  const [requirementsText, setRequirementsText] = useState('');
  const [seoTitle, setSeoTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');

  // Pricing state
  const [pricingType, setPricingType] = useState<PricingTypeKind>('FREE');
  const [regularPrice, setRegularPrice] = useState('0');
  const [salePrice, setSalePrice] = useState('');
  const [taxPercentage, setTaxPercentage] = useState('0');
  const [currency, setCurrency] = useState('INR');
  const [validityDays, setValidityDays] = useState('');
  const [certificateEnabled, setCertificateEnabled] = useState(false);

  // Curriculum forms
  const [newModuleTitle, setNewModuleTitle] = useState('');
  const [newModuleDesc, setNewModuleDesc] = useState('');
  const [lessonTargetModuleId, setLessonTargetModuleId] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState('');
  const [lessonType, setLessonType] = useState<LessonTypeKind>('VIDEO');
  const [videoProvider, setVideoProvider] = useState<VideoProviderKind>('YOUTUBE');
  const [videoReference, setVideoReference] = useState('');
  const [lessonText, setLessonText] = useState('');
  const [lessonDuration, setLessonDuration] = useState('');
  const [lessonPreview, setLessonPreview] = useState(false);
  const [lessonAllowDownload, setLessonAllowDownload] = useState(false);
  const [resourceInputs, setResourceInputs] = useState<
    Record<string, { title: string; fileUrl: string }>
  >({});

  useEffect(() => {
    const c = courseQuery.data;
    if (!c) return;
    setTitle(c.title);
    setSlug(c.slug);
    setStatus(c.status);
    setShortDescription(c.shortDescription ?? '');
    setFullDescription(c.fullDescription ?? '');
    setThumbnailUrl(c.thumbnailUrl ?? '');
    setFeaturedImageUrl(c.featuredImageUrl ?? '');
    setPreviewVideoUrl(c.previewVideoUrl ?? '');
    setCategoryId(c.category?.id ?? '');
    setSubcategoryId(c.subcategory?.id ?? '');
    setInstructorId(c.instructor?.id ?? '');
    setClassGrade(c.classGrade ?? '');
    setAcademicSession(c.academicSession ?? '');
    setLanguage(c.language);
    setDifficulty(c.difficulty);
    setDurationText(c.durationText ?? '');
    setOutcomesText(c.learningOutcomes.join('\n'));
    setRequirementsText(c.requirements.join('\n'));
    setSeoTitle(c.seoTitle ?? '');
    setMetaDescription(c.metaDescription ?? '');
    setPricingType(c.pricingType);
    setRegularPrice(String(c.regularPrice));
    setSalePrice(c.salePrice !== null ? String(c.salePrice) : '');
    setTaxPercentage(String(c.taxPercentage));
    setCurrency(c.currency);
    setValidityDays(c.validityDays !== null ? String(c.validityDays) : '');
    setCertificateEnabled(c.certificateEnabled);
  }, [courseQuery.data]);

  const invalidateCourse = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'course', id] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'courses'] });
  };

  const saveMutation = useMutation({
    mutationFn: () =>
      updateAdminCourse(id, {
        title,
        slug,
        status,
        shortDescription: shortDescription || null,
        fullDescription: fullDescription || null,
        thumbnailUrl: thumbnailUrl || null,
        featuredImageUrl: featuredImageUrl || null,
        previewVideoUrl: previewVideoUrl || null,
        categoryId: categoryId || null,
        subcategoryId: subcategoryId || null,
        instructorId: instructorId || null,
        classGrade: classGrade || null,
        academicSession: academicSession || null,
        language,
        difficulty,
        durationText: durationText || null,
        learningOutcomes: outcomesText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        requirements: requirementsText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
        seoTitle: seoTitle || null,
        metaDescription: metaDescription || null,
        pricingType,
        regularPrice: pricingType === 'FREE' ? 0 : Number(regularPrice || 0),
        salePrice: pricingType === 'PAID' && salePrice ? Number(salePrice) : null,
        taxPercentage: Number(taxPercentage || 0),
        currency,
        validityDays: validityDays ? Number(validityDays) : null,
        certificateEnabled,
      }),
    onSuccess: () => {
      setFeedback({ type: 'success', text: 'Course details saved.' });
      invalidateCourse();
    },
    onError: (err) => {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save course.',
      });
    },
  });

  const addModuleMutation = useMutation({
    mutationFn: () => createCourseModule(id, { title: newModuleTitle, description: newModuleDesc }),
    onSuccess: () => {
      setNewModuleTitle('');
      setNewModuleDesc('');
      invalidateCourse();
    },
  });

  const deleteModuleMutation = useMutation({
    mutationFn: deleteCourseModule,
    onSuccess: invalidateCourse,
  });

  const reorderModulesMutation = useMutation({
    mutationFn: (orderedIds: string[]) => reorderCourseModules(id, orderedIds),
    onSuccess: invalidateCourse,
  });

  const addLessonMutation = useMutation({
    mutationFn: (moduleId: string) =>
      createCourseLesson(moduleId, {
        title: lessonTitle,
        lessonType,
        videoProvider: lessonType === 'VIDEO' ? videoProvider : null,
        videoReference: videoReference || null,
        textContent: lessonType === 'TEXT' ? lessonText : null,
        durationSeconds: lessonDuration ? Number(lessonDuration) * 60 : null,
        isFreePreview: lessonPreview,
        allowDownload: lessonAllowDownload,
      }),
    onSuccess: () => {
      setLessonTargetModuleId(null);
      setLessonTitle('');
      setVideoReference('');
      setLessonText('');
      setLessonDuration('');
      setLessonPreview(false);
      setLessonAllowDownload(false);
      invalidateCourse();
    },
  });

  const toggleLessonPreviewMutation = useMutation({
    mutationFn: ({ lessonId, isFreePreview }: { lessonId: string; isFreePreview: boolean }) =>
      updateCourseLesson(lessonId, { isFreePreview }),
    onSuccess: invalidateCourse,
  });

  const deleteLessonMutation = useMutation({
    mutationFn: deleteCourseLesson,
    onSuccess: invalidateCourse,
  });

  const addResourceMutation = useMutation({
    mutationFn: ({ lessonId, title: rTitle, fileUrl }: { lessonId: string; title: string; fileUrl: string }) =>
      addLessonResource(lessonId, { title: rTitle, fileUrl, isDownloadable: true }),
    onSuccess: (_, vars) => {
      setResourceInputs((prev) => ({ ...prev, [vars.lessonId]: { title: '', fileUrl: '' } }));
      invalidateCourse();
    },
  });

  const deleteResourceMutation = useMutation({
    mutationFn: deleteLessonResource,
    onSuccess: invalidateCourse,
  });

  const course = courseQuery.data;
  const moveModule = (idx: number, dir: -1 | 1) => {
    if (!course) return;
    const target = idx + dir;
    if (target < 0 || target >= course.modules.length) return;
    const ids = course.modules.map((m) => m.id);
    const [item] = ids.splice(idx, 1);
    if (!item) return;
    ids.splice(target, 0, item);
    reorderModulesMutation.mutate(ids);
  };

  return (
    <AdminShell>
      <AuthGuard loginPath="/admin/login" requiredPermissions={[PERMISSIONS.COURSES_MANAGE]}>
        <div className="space-y-6">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <Button asChild variant="outline" size="sm">
                <Link href="/admin/courses">
                  <ArrowLeft className="h-4 w-4" />
                  All Courses
                </Link>
              </Button>
              <div>
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                  {title || 'Course Builder'}
                </h1>
                <p className="text-xs text-muted-foreground">/{slug}</p>
              </div>
            </div>
            <Button onClick={() => saveMutation.mutate()} disabled={saveMutation.isPending}>
              <Save className="h-4 w-4" />
              {saveMutation.isPending ? 'Saving...' : 'Save Course'}
            </Button>
          </div>

          {feedback ? (
            <Alert variant={feedback.type === 'success' ? 'success' : 'destructive'}>
              {feedback.text}
            </Alert>
          ) : null}

          <div className="flex flex-wrap gap-2 border-b pb-3">
            <Button
              size="sm"
              variant={tab === 'details' ? 'default' : 'outline'}
              onClick={() => setTab('details')}
            >
              Details &amp; SEO
            </Button>
            <Button
              size="sm"
              variant={tab === 'pricing' ? 'default' : 'outline'}
              onClick={() => setTab('pricing')}
            >
              Pricing &amp; Validity
            </Button>
            <Button
              size="sm"
              variant={tab === 'curriculum' ? 'default' : 'outline'}
              onClick={() => setTab('curriculum')}
            >
              Curriculum ({course?.modules.length ?? 0} modules)
            </Button>
          </div>

          {courseQuery.isLoading ? (
            <Skeleton className="h-72 w-full" />
          ) : tab === 'details' ? (
            <Card>
              <CardContent className="space-y-4 pt-6">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="space-y-1.5 sm:col-span-2">
                    <Label>Course Title</Label>
                    <Input value={title} onChange={(e) => setTitle(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Status</Label>
                    <select
                      value={status}
                      onChange={(e) => setStatus(e.target.value as PublishStatusType)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="DRAFT">DRAFT</option>
                      <option value="PUBLISHED">PUBLISHED</option>
                      <option value="ARCHIVED">ARCHIVED</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Slug</Label>
                    <Input value={slug} onChange={(e) => setSlug(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Category</Label>
                    <select
                      value={categoryId}
                      onChange={(e) => setCategoryId(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="">None</option>
                      {categoriesQuery.data?.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Instructor</Label>
                    <select
                      value={instructorId}
                      onChange={(e) => setInstructorId(e.target.value)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="">Unassigned</option>
                      {instructorsQuery.data?.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.fullName}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Difficulty</Label>
                    <select
                      value={difficulty}
                      onChange={(e) => setDifficulty(e.target.value as DifficultyLevelKind)}
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      <option value="ALL_LEVELS">All Levels</option>
                      <option value="BEGINNER">Beginner</option>
                      <option value="INTERMEDIATE">Intermediate</option>
                      <option value="ADVANCED">Advanced</option>
                    </select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Language</Label>
                    <Input value={language} onChange={(e) => setLanguage(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Duration (e.g. 24 Hours)</Label>
                    <Input value={durationText} onChange={(e) => setDurationText(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Class / Grade</Label>
                    <Input value={classGrade} onChange={(e) => setClassGrade(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Academic Session</Label>
                    <Input
                      value={academicSession}
                      onChange={(e) => setAcademicSession(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Thumbnail URL</Label>
                    <Input value={thumbnailUrl} onChange={(e) => setThumbnailUrl(e.target.value)} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label>Short Description</Label>
                  <Input
                    value={shortDescription}
                    onChange={(e) => setShortDescription(e.target.value)}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label>Full Course Description</Label>
                  <RichTextEditor value={fullDescription} onChange={setFullDescription} />
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>Learning Outcomes (one per line)</Label>
                    <textarea
                      rows={4}
                      value={outcomesText}
                      onChange={(e) => setOutcomesText(e.target.value)}
                      className="w-full rounded-md border border-input bg-background p-2.5 text-sm"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Requirements (one per line)</Label>
                    <textarea
                      rows={4}
                      value={requirementsText}
                      onChange={(e) => setRequirementsText(e.target.value)}
                      className="w-full rounded-md border border-input bg-background p-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-4 border-t pt-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>SEO Title</Label>
                    <Input value={seoTitle} onChange={(e) => setSeoTitle(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label>Meta Description</Label>
                    <Input
                      value={metaDescription}
                      onChange={(e) => setMetaDescription(e.target.value)}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : tab === 'pricing' ? (
            <Card>
              <CardHeader>
                <CardTitle>Pricing &amp; Access Validity</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label>Pricing Type</Label>
                  <select
                    value={pricingType}
                    onChange={(e) => setPricingType(e.target.value as PricingTypeKind)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option value="FREE">Free Course</option>
                    <option value="PAID">Paid Course</option>
                  </select>
                </div>
                {pricingType === 'PAID' ? (
                  <>
                    <div className="space-y-1.5">
                      <Label>Regular Price</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={regularPrice}
                        onChange={(e) => setRegularPrice(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Sale Price (Optional)</Label>
                      <Input
                        type="number"
                        min="0"
                        step="0.01"
                        value={salePrice}
                        onChange={(e) => setSalePrice(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Tax %</Label>
                      <Input
                        type="number"
                        min="0"
                        max="100"
                        value={taxPercentage}
                        onChange={(e) => setTaxPercentage(e.target.value)}
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label>Currency</Label>
                      <Input value={currency} onChange={(e) => setCurrency(e.target.value)} />
                    </div>
                  </>
                ) : null}
                <div className="space-y-1.5">
                  <Label>Access Validity (Days, blank = lifetime)</Label>
                  <Input
                    type="number"
                    min="1"
                    value={validityDays}
                    onChange={(e) => setValidityDays(e.target.value)}
                  />
                </div>
                <label className="flex items-center gap-2 pt-6 text-sm sm:col-span-3">
                  <input
                    type="checkbox"
                    checked={certificateEnabled}
                    onChange={(e) => setCertificateEnabled(e.target.checked)}
                  />
                  <span>Issue completion certificate when 100% completed</span>
                </label>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle className="text-base">Add Curriculum Module</CardTitle>
                </CardHeader>
                <CardContent>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      addModuleMutation.mutate();
                    }}
                    className="grid gap-3 sm:grid-cols-4"
                  >
                    <Input
                      placeholder="Module Title (e.g. Unit 1: Mechanics)"
                      value={newModuleTitle}
                      onChange={(e) => setNewModuleTitle(e.target.value)}
                      required
                    />
                    <Input
                      placeholder="Description (optional)"
                      value={newModuleDesc}
                      onChange={(e) => setNewModuleDesc(e.target.value)}
                      className="sm:col-span-2"
                    />
                    <Button type="submit" disabled={addModuleMutation.isPending}>
                      <Plus className="h-4 w-4" />
                      Add Module
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {course?.modules.map((mod, mIdx) => (
                <Card key={mod.id}>
                  <CardHeader className="flex flex-row items-center justify-between space-y-0">
                    <div>
                      <CardTitle className="text-base">
                        Module {mIdx + 1}: {mod.title}
                      </CardTitle>
                      {mod.description ? <CardDescription>{mod.description}</CardDescription> : null}
                    </div>
                    <div className="flex gap-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setLessonTargetModuleId(mod.id)}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Lesson
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={mIdx === 0}
                        onClick={() => moveModule(mIdx, -1)}
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={mIdx === course.modules.length - 1}
                        onClick={() => moveModule(mIdx, 1)}
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="text-destructive"
                        onClick={() => deleteModuleMutation.mutate(mod.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="space-y-4">
                    {lessonTargetModuleId === mod.id ? (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          addLessonMutation.mutate(mod.id);
                        }}
                        className="space-y-3 rounded-lg border bg-muted/30 p-4"
                      >
                        <div className="grid gap-3 sm:grid-cols-3">
                          <Input
                            placeholder="Lesson Title"
                            value={lessonTitle}
                            onChange={(e) => setLessonTitle(e.target.value)}
                            required
                          />
                          <select
                            value={lessonType}
                            onChange={(e) => setLessonType(e.target.value as LessonTypeKind)}
                            className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                          >
                            <option value="VIDEO">VIDEO</option>
                            <option value="TEXT">TEXT</option>
                            <option value="PDF">PDF</option>
                            <option value="DOWNLOADABLE">DOWNLOADABLE</option>
                            <option value="EXTERNAL_RESOURCE">EXTERNAL_RESOURCE</option>
                          </select>
                          <Input
                            type="number"
                            min="1"
                            placeholder="Duration (minutes)"
                            value={lessonDuration}
                            onChange={(e) => setLessonDuration(e.target.value)}
                          />
                        </div>

                        {lessonType === 'VIDEO' ? (
                          <div className="grid gap-3 sm:grid-cols-3">
                            <select
                              value={videoProvider}
                              onChange={(e) => setVideoProvider(e.target.value as VideoProviderKind)}
                              className="flex h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                            >
                              <option value="YOUTUBE">YouTube</option>
                              <option value="VIMEO">Vimeo</option>
                              <option value="SELF_HOSTED">Self-Hosted MP4</option>
                            </select>
                            <Input
                              placeholder="Video URL / Embed Reference"
                              value={videoReference}
                              onChange={(e) => setVideoReference(e.target.value)}
                              className="sm:col-span-2"
                            />
                          </div>
                        ) : null}

                        {lessonType === 'TEXT' ? (
                          <RichTextEditor value={lessonText} onChange={setLessonText} />
                        ) : null}

                        <div className="flex flex-wrap gap-4 text-sm">
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={lessonPreview}
                              onChange={(e) => setLessonPreview(e.target.checked)}
                            />
                            <span>Free Preview Lesson</span>
                          </label>
                          <label className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={lessonAllowDownload}
                              onChange={(e) => setLessonAllowDownload(e.target.checked)}
                            />
                            <span>Allow Resource Downloads</span>
                          </label>
                        </div>

                        <div className="flex gap-2">
                          <Button type="submit" size="sm" disabled={addLessonMutation.isPending}>
                            Save Lesson
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setLessonTargetModuleId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </form>
                    ) : null}

                    {mod.lessons.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No lessons in this module.</p>
                    ) : (
                      <div className="divide-y rounded-lg border">
                        {mod.lessons.map((lesson, lIdx) => {
                          const rInput = resourceInputs[lesson.id] ?? { title: '', fileUrl: '' };
                          return (
                            <div key={lesson.id} className="space-y-2 p-3 text-sm">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <span className="font-medium">
                                    {lIdx + 1}. {lesson.title}
                                  </span>
                                  <Badge variant="outline">{lesson.lessonType}</Badge>
                                  {lesson.isFreePreview ? (
                                    <Badge variant="success">Free Preview</Badge>
                                  ) : null}
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      toggleLessonPreviewMutation.mutate({
                                        lessonId: lesson.id,
                                        isFreePreview: !lesson.isFreePreview,
                                      })
                                    }
                                  >
                                    {lesson.isFreePreview ? 'Disable Preview' : 'Set Preview'}
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="text-destructive"
                                    onClick={() => deleteLessonMutation.mutate(lesson.id)}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>

                              {lesson.resources.length > 0 ? (
                                <div className="flex flex-wrap gap-2 pl-4">
                                  {lesson.resources.map((res) => (
                                    <Badge key={res.id} variant="secondary" className="gap-1.5">
                                      {res.title}
                                      <button
                                        type="button"
                                        onClick={() => deleteResourceMutation.mutate(res.id)}
                                        className="hover:text-destructive"
                                      >
                                        ×
                                      </button>
                                    </Badge>
                                  ))}
                                </div>
                              ) : null}

                              <div className="flex flex-wrap gap-2 pl-4 pt-1">
                                <Input
                                  placeholder="Attachment title"
                                  value={rInput.title}
                                  onChange={(e) =>
                                    setResourceInputs((prev) => ({
                                      ...prev,
                                      [lesson.id]: { ...rInput, title: e.target.value },
                                    }))
                                  }
                                  className="h-8 w-44"
                                />
                                <Input
                                  placeholder="File URL (Media Library)"
                                  value={rInput.fileUrl}
                                  onChange={(e) =>
                                    setResourceInputs((prev) => ({
                                      ...prev,
                                      [lesson.id]: { ...rInput, fileUrl: e.target.value },
                                    }))
                                  }
                                  className="h-8 w-64"
                                />
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  disabled={!rInput.title || !rInput.fileUrl}
                                  onClick={() =>
                                    addResourceMutation.mutate({
                                      lessonId: lesson.id,
                                      title: rInput.title,
                                      fileUrl: rInput.fileUrl,
                                    })
                                  }
                                >
                                  Attach Resource
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      </AuthGuard>
    </AdminShell>
  );
}
