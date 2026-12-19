import type {
  CategorySummary,
  CategoryTargetTypeKind,
  CourseDetail,
  CourseLessonSummary,
  CourseListItem,
  CourseModuleSummary,
  InstructorSummary,
  LessonResourceSummary,
  PaginationMeta,
  PricingTypeKind,
  PublishStatusType,
  StudentCourseEnrollmentSummary,
  StudentCoursePlayerData,
  SubjectSummary,
} from '@lms/shared';
import { apiRequest, apiRequestWithMeta } from '@/lib/apiClient';

// Categories
export async function fetchAdminCategories(targetType?: CategoryTargetTypeKind): Promise<CategorySummary[]> {
  const qs = new URLSearchParams({ includeInactive: 'true' });
  if (targetType) qs.set('targetType', targetType);
  return apiRequest<CategorySummary[]>(`/admin/categories?${qs.toString()}`);
}

export async function createAdminCategory(input: {
  name: string;
  slug: string;
  targetType: CategoryTargetTypeKind;
  description?: string | null;
  parentId?: string | null;
  isActive?: boolean;
}): Promise<CategorySummary> {
  return apiRequest<CategorySummary>('/admin/categories', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateAdminCategory(
  id: string,
  input: Partial<{ name: string; slug: string; isActive: boolean; parentId: string | null }>,
): Promise<CategorySummary> {
  return apiRequest<CategorySummary>(`/admin/categories/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteAdminCategory(id: string, reassignToCategoryId?: string): Promise<void> {
  const qs = reassignToCategoryId
    ? `?reassignToCategoryId=${encodeURIComponent(reassignToCategoryId)}`
    : '';
  await apiRequest<{ deleted: boolean }>(`/admin/categories/${id}${qs}`, { method: 'DELETE' });
}

// Subjects & Topics
export async function fetchAdminSubjects(): Promise<SubjectSummary[]> {
  return apiRequest<SubjectSummary[]>('/admin/subjects');
}

export async function createAdminSubject(input: {
  name: string;
  slug: string;
  description?: string;
}): Promise<SubjectSummary> {
  return apiRequest<SubjectSummary>('/admin/subjects', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteAdminSubject(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/subjects/${id}`, { method: 'DELETE' });
}

export async function createAdminTopic(input: {
  subjectId: string;
  name: string;
  slug: string;
}): Promise<void> {
  await apiRequest('/admin/topics', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteAdminTopic(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/topics/${id}`, { method: 'DELETE' });
}

// Instructors
export async function fetchAdminInstructors(): Promise<InstructorSummary[]> {
  return apiRequest<InstructorSummary[]>('/admin/instructors');
}

export async function createAdminInstructor(input: {
  fullName?: string;
  email?: string;
  password?: string;
  userId?: string;
  headline?: string;
  bio?: string;
}): Promise<InstructorSummary> {
  return apiRequest<InstructorSummary>('/admin/instructors', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateAdminInstructor(
  id: string,
  input: { headline?: string | null; bio?: string | null; isActive?: boolean },
): Promise<InstructorSummary> {
  return apiRequest<InstructorSummary>(`/admin/instructors/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

// Admin Courses & Curriculum
export async function fetchAdminCourses(params: {
  page?: number;
  limit?: number;
  search?: string;
  status?: string;
  categoryId?: string;
  pricingType?: string;
}): Promise<{ courses: CourseListItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params.page) qs.set('page', String(params.page));
  if (params.limit) qs.set('limit', String(params.limit));
  if (params.search) qs.set('search', params.search);
  if (params.status) qs.set('status', params.status);
  if (params.categoryId) qs.set('categoryId', params.categoryId);
  if (params.pricingType) qs.set('pricingType', params.pricingType);

  const res = await apiRequestWithMeta<CourseListItem[]>(`/admin/courses?${qs.toString()}`);
  return {
    courses: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
  };
}

export async function fetchAdminCourseById(id: string): Promise<CourseDetail> {
  return apiRequest<CourseDetail>(`/admin/courses/${id}`);
}

export async function createAdminCourse(input: {
  title: string;
  slug: string;
  pricingType: PricingTypeKind;
  regularPrice: number;
  status?: PublishStatusType;
}): Promise<CourseDetail> {
  return apiRequest<CourseDetail>('/admin/courses', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateAdminCourse(
  id: string,
  input: Record<string, unknown>,
): Promise<CourseDetail> {
  return apiRequest<CourseDetail>(`/admin/courses/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteAdminCourse(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/courses/${id}`, { method: 'DELETE' });
}

export async function createCourseModule(
  courseId: string,
  input: { title: string; description?: string },
): Promise<CourseModuleSummary> {
  return apiRequest<CourseModuleSummary>(`/admin/courses/${courseId}/modules`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteCourseModule(moduleId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/modules/${moduleId}`, { method: 'DELETE' });
}

export async function reorderCourseModules(courseId: string, orderedIds: string[]): Promise<void> {
  await apiRequest(`/admin/courses/${courseId}/modules/reorder`, {
    method: 'PATCH',
    body: JSON.stringify({ orderedIds }),
  });
}

export async function createCourseLesson(
  moduleId: string,
  input: {
    title: string;
    description?: string | null;
    lessonType: string;
    videoProvider?: string | null;
    videoReference?: string | null;
    textContent?: string | null;
    durationSeconds?: number | null;
    isFreePreview?: boolean;
    allowDownload?: boolean;
  },
): Promise<CourseLessonSummary> {
  return apiRequest<CourseLessonSummary>(`/admin/modules/${moduleId}/lessons`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateCourseLesson(
  lessonId: string,
  input: Record<string, unknown>,
): Promise<CourseLessonSummary> {
  return apiRequest<CourseLessonSummary>(`/admin/lessons/${lessonId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteCourseLesson(lessonId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/lessons/${lessonId}`, { method: 'DELETE' });
}

export async function addLessonResource(
  lessonId: string,
  input: { title: string; fileUrl: string; isDownloadable?: boolean },
): Promise<LessonResourceSummary> {
  return apiRequest<LessonResourceSummary>(`/admin/lessons/${lessonId}/resources`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteLessonResource(resourceId: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/resources/${resourceId}`, { method: 'DELETE' });
}

// Public Catalog
export async function fetchPublicCategories(
  targetType?: CategoryTargetTypeKind,
): Promise<CategorySummary[]> {
  const qs = targetType ? `?targetType=${targetType}` : '';
  return apiRequest<CategorySummary[]>(`/public/categories${qs}`);
}

export async function fetchPublicCourses(params?: {
  page?: number;
  limit?: number;
  search?: string;
  categorySlug?: string;
  pricingType?: string;
  difficulty?: string;
}): Promise<{ courses: CourseListItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.search) qs.set('search', params.search);
  if (params?.categorySlug) qs.set('categorySlug', params.categorySlug);
  if (params?.pricingType) qs.set('pricingType', params.pricingType);
  if (params?.difficulty) qs.set('difficulty', params.difficulty);

  const res = await apiRequestWithMeta<CourseListItem[]>(`/public/courses?${qs.toString()}`);
  return {
    courses: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
  };
}

export async function fetchPublicCourseBySlug(slug: string): Promise<CourseDetail> {
  return apiRequest<CourseDetail>(`/public/courses/${encodeURIComponent(slug)}`);
}

// Student Learning
export async function fetchStudentCourses(): Promise<StudentCourseEnrollmentSummary[]> {
  return apiRequest<StudentCourseEnrollmentSummary[]>('/student/courses');
}

export async function enrollInFreeCourse(courseId: string): Promise<{
  enrollmentId: string;
  status: string;
  alreadyEnrolled: boolean;
}> {
  return apiRequest(`/student/courses/${courseId}/enroll`, { method: 'POST' });
}

export async function fetchStudentCoursePlayer(slug: string): Promise<StudentCoursePlayerData> {
  return apiRequest<StudentCoursePlayerData>(`/student/courses/${encodeURIComponent(slug)}/learn`);
}

export async function updateStudentLessonProgress(
  courseId: string,
  lessonId: string,
  input: { isCompleted: boolean; watchedSeconds?: number },
): Promise<{
  progressPercent: number;
  completedAt: string | null;
  completedLessonIds: string[];
}> {
  return apiRequest(`/student/courses/${courseId}/lessons/${lessonId}/progress`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}
