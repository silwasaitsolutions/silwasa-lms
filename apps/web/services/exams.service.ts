import type {
  ExamAttemptState,
  ExamResultDetail,
  LeaderboardEntry,
  PaginationMeta,
  PricingTypeKind,
  PublishStatusType,
  QuestionSummary,
  StudentAttemptHistoryItem,
  StudentTestSeriesEnrollmentSummary,
  TestDetail,
  TestListItem,
  TestSeriesDetail,
  TestSeriesListItem,
  TestTypeKind,
} from '@lms/shared';
import { apiRequest, apiRequestWithMeta } from '@/lib/apiClient';

// Admin Question Bank
export async function fetchAdminQuestions(params?: {
  page?: number;
  limit?: number;
  search?: string;
  subjectId?: string;
  questionType?: string;
  difficulty?: string;
}): Promise<{ questions: QuestionSummary[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.search) qs.set('search', params.search);
  if (params?.subjectId) qs.set('subjectId', params.subjectId);
  if (params?.questionType) qs.set('questionType', params.questionType);
  if (params?.difficulty) qs.set('difficulty', params.difficulty);

  const res = await apiRequestWithMeta<QuestionSummary[]>(`/admin/questions?${qs.toString()}`);
  return {
    questions: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
  };
}

export async function createAdminQuestion(input: Record<string, unknown>): Promise<QuestionSummary> {
  return apiRequest<QuestionSummary>('/admin/questions', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function deleteAdminQuestion(id: string): Promise<void> {
  await apiRequest<{ deleted: boolean }>(`/admin/questions/${id}`, { method: 'DELETE' });
}

export async function importQuestionsCsv(file: File): Promise<{
  importedCount: number;
  errors: Array<{ row: number; message: string }>;
}> {
  const fd = new FormData();
  fd.append('file', file);
  return apiRequest('/admin/questions/import-csv', {
    method: 'POST',
    body: fd,
  });
}

// Admin Test Series
export async function fetchAdminTestSeries(params?: {
  page?: number;
  limit?: number;
  search?: string;
}): Promise<{ testSeries: TestSeriesListItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.search) qs.set('search', params.search);

  const res = await apiRequestWithMeta<TestSeriesListItem[]>(
    `/admin/test-series?${qs.toString()}`,
  );
  return {
    testSeries: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
  };
}

export async function createAdminTestSeries(input: {
  title: string;
  slug: string;
  pricingType: PricingTypeKind;
  regularPrice: number;
  status?: PublishStatusType;
  examType?: string;
  validityDays?: number | null;
}): Promise<TestSeriesDetail> {
  return apiRequest<TestSeriesDetail>('/admin/test-series', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateAdminTestSeries(
  id: string,
  input: Record<string, unknown>,
): Promise<TestSeriesDetail> {
  return apiRequest<TestSeriesDetail>(`/admin/test-series/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteAdminTestSeries(id: string): Promise<void> {
  await apiRequest(`/admin/test-series/${id}`, { method: 'DELETE' });
}

// Admin Tests & Sections
export async function fetchAdminTests(params?: {
  page?: number;
  limit?: number;
  search?: string;
  testSeriesId?: string;
}): Promise<{ tests: TestListItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.search) qs.set('search', params.search);
  if (params?.testSeriesId) qs.set('testSeriesId', params.testSeriesId);

  const res = await apiRequestWithMeta<TestListItem[]>(`/admin/tests?${qs.toString()}`);
  return {
    tests: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
  };
}

export async function fetchAdminTestById(id: string): Promise<TestDetail> {
  return apiRequest<TestDetail>(`/admin/tests/${id}`);
}

export async function createAdminTest(input: {
  title: string;
  slug: string;
  testSeriesId?: string | null;
  testType: TestTypeKind;
  durationMinutes: number;
  maximumMarks: number;
  passingMarks: number;
  isFree: boolean;
  status: PublishStatusType;
}): Promise<TestDetail> {
  return apiRequest<TestDetail>('/admin/tests', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function updateAdminTest(
  id: string,
  input: Record<string, unknown>,
): Promise<TestDetail> {
  return apiRequest<TestDetail>(`/admin/tests/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function deleteAdminTest(id: string): Promise<void> {
  await apiRequest(`/admin/tests/${id}`, { method: 'DELETE' });
}

export async function createTestSection(
  testId: string,
  input: { title: string; subjectId?: string | null; durationMinutes?: number | null },
) {
  return apiRequest(`/admin/tests/${testId}/sections`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function assignTestQuestions(
  testId: string,
  items: Array<{ questionId: string; sectionId?: string | null }>,
): Promise<TestDetail> {
  return apiRequest<TestDetail>(`/admin/tests/${testId}/questions`, {
    method: 'POST',
    body: JSON.stringify({ items }),
  });
}

export async function removeTestQuestion(testId: string, questionId: string): Promise<TestDetail> {
  return apiRequest<TestDetail>(`/admin/tests/${testId}/questions/${questionId}`, {
    method: 'DELETE',
  });
}

// Public Catalog & Leaderboards
export async function fetchPublicTestSeries(params?: {
  page?: number;
  limit?: number;
  search?: string;
  pricingType?: string;
}): Promise<{ testSeries: TestSeriesListItem[]; meta: PaginationMeta }> {
  const qs = new URLSearchParams();
  if (params?.page) qs.set('page', String(params.page));
  if (params?.limit) qs.set('limit', String(params.limit));
  if (params?.search) qs.set('search', params.search);
  if (params?.pricingType) qs.set('pricingType', params.pricingType);

  const res = await apiRequestWithMeta<TestSeriesListItem[]>(
    `/public/test-series?${qs.toString()}`,
  );
  return {
    testSeries: res.data,
    meta: res.meta ?? { page: 1, limit: 20, total: res.data.length, totalPages: 1 },
  };
}

export async function fetchPublicTestSeriesBySlug(slug: string): Promise<TestSeriesDetail> {
  return apiRequest<TestSeriesDetail>(`/public/test-series/${encodeURIComponent(slug)}`);
}

export async function fetchPublicPracticeTests(): Promise<{
  tests: TestListItem[];
  meta: PaginationMeta;
}> {
  const res = await apiRequestWithMeta<TestListItem[]>('/public/practice-tests?limit=50');
  return {
    tests: res.data,
    meta: res.meta ?? { page: 1, limit: 50, total: res.data.length, totalPages: 1 },
  };
}

export async function fetchPublicLeaderboard(params?: {
  testId?: string;
  period?: 'all' | 'weekly' | 'monthly';
}): Promise<LeaderboardEntry[]> {
  const qs = new URLSearchParams();
  if (params?.testId) qs.set('testId', params.testId);
  if (params?.period) qs.set('period', params.period);
  return apiRequest<LeaderboardEntry[]>(`/public/leaderboards?${qs.toString()}`);
}

// Student Examination Engine
export async function fetchStudentTestSeries(): Promise<StudentTestSeriesEnrollmentSummary[]> {
  return apiRequest<StudentTestSeriesEnrollmentSummary[]>('/student/test-series');
}

export async function enrollFreeTestSeries(id: string) {
  return apiRequest(`/student/test-series/${id}/enroll`, { method: 'POST' });
}

export async function fetchStudentAttemptHistory(): Promise<StudentAttemptHistoryItem[]> {
  return apiRequest<StudentAttemptHistoryItem[]>('/student/exams/attempts');
}

export async function startTestAttempt(testId: string): Promise<ExamAttemptState> {
  return apiRequest<ExamAttemptState>(`/student/tests/${testId}/start`, { method: 'POST' });
}

export async function fetchAttemptState(attemptId: string): Promise<ExamAttemptState> {
  return apiRequest<ExamAttemptState>(`/student/exams/attempts/${attemptId}`);
}

export async function saveAttemptAnswer(
  attemptId: string,
  input: {
    questionId: string;
    selectedAnswer?: unknown;
    isMarkedForReview?: boolean;
    timeSpentSeconds?: number;
  },
): Promise<{ saved: true; remainingSeconds: number }> {
  return apiRequest(`/student/exams/attempts/${attemptId}/answer`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export async function submitAttempt(
  attemptId: string,
  autoSubmitted = false,
): Promise<{ attemptId: string; status: string; resultPublished: boolean }> {
  return apiRequest(`/student/exams/attempts/${attemptId}/submit`, {
    method: 'POST',
    body: JSON.stringify({ autoSubmitted }),
  });
}

export async function fetchAttemptResult(attemptId: string): Promise<ExamResultDetail> {
  return apiRequest<ExamResultDetail>(`/student/exams/attempts/${attemptId}/result`);
}
