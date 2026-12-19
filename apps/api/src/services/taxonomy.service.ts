import type { CategorySummary, CategoryTargetTypeKind, SubjectSummary, TopicSummary } from '@lms/shared';
import type { CategoryTargetType } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { taxonomyRepository } from '../repositories/taxonomy.repository.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';

function mapCategory(
  row: Awaited<ReturnType<typeof taxonomyRepository.listCategories>>[number],
): CategorySummary {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    targetType: row.targetType as CategoryTargetTypeKind,
    description: row.description,
    imageUrl: row.imageUrl,
    icon: row.icon,
    parentId: row.parentId,
    displayOrder: row.displayOrder,
    isActive: row.isActive,
    seoTitle: row.seoTitle,
    metaDescription: row.metaDescription,
    courseCount: row._count.courses,
    testSeriesCount: row._count.testSeries,
  };
}

function buildCategoryTree(flat: CategorySummary[]): CategorySummary[] {
  const byParent = new Map<string | null, CategorySummary[]>();
  for (const cat of flat) {
    const list = byParent.get(cat.parentId) ?? [];
    list.push(cat);
    byParent.set(cat.parentId, list);
  }

  const attach = (node: CategorySummary): CategorySummary => ({
    ...node,
    children: (byParent.get(node.id) ?? []).map(attach),
  });

  return (byParent.get(null) ?? []).map(attach);
}

export class TaxonomyService {
  async listCategories(params: {
    targetType?: CategoryTargetType;
    includeInactive: boolean;
    asTree?: boolean;
  }): Promise<CategorySummary[]> {
    const rows = await taxonomyRepository.listCategories(params);
    const flat = rows.map(mapCategory);
    return params.asTree ? buildCategoryTree(flat) : flat;
  }

  async createCategory(
    actorUserId: string,
    input: {
      name: string;
      slug: string;
      targetType: CategoryTargetType;
      description?: string | null;
      imageUrl?: string | null;
      icon?: string | null;
      parentId?: string | null;
      displayOrder: number;
      isActive: boolean;
      seoTitle?: string | null;
      metaDescription?: string | null;
    },
    meta: RequestMeta,
  ): Promise<CategorySummary> {
    const existing = await taxonomyRepository.findCategoryBySlug(input.slug, input.targetType);
    if (existing) {
      throw new AppError(
        'A category with this slug already exists for this type.',
        409,
        'SLUG_EXISTS',
      );
    }

    if (input.parentId) {
      const parent = await taxonomyRepository.findCategoryById(input.parentId);
      if (!parent || parent.targetType !== input.targetType) {
        throw new AppError('Parent category is invalid.', 400, 'INVALID_PARENT_CATEGORY');
      }
    }

    const created = await taxonomyRepository.createCategory({
      name: input.name,
      slug: input.slug,
      targetType: input.targetType,
      description: input.description ?? null,
      imageUrl: input.imageUrl ?? null,
      icon: input.icon ?? null,
      parentId: input.parentId ?? null,
      displayOrder: input.displayOrder,
      isActive: input.isActive,
      seoTitle: input.seoTitle ?? null,
      metaDescription: input.metaDescription ?? null,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'CATEGORY_CREATED',
      entityType: 'Category',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapCategory(created);
  }

  async updateCategory(
    actorUserId: string,
    id: string,
    input: Partial<{
      name: string;
      slug: string;
      description: string | null;
      imageUrl: string | null;
      icon: string | null;
      parentId: string | null;
      displayOrder: number;
      isActive: boolean;
      seoTitle: string | null;
      metaDescription: string | null;
    }>,
    meta: RequestMeta,
  ): Promise<CategorySummary> {
    const existing = await taxonomyRepository.findCategoryById(id);
    if (!existing) {
      throw new AppError('Category not found.', 404, 'CATEGORY_NOT_FOUND');
    }

    if (input.slug && input.slug !== existing.slug) {
      const conflict = await taxonomyRepository.findCategoryBySlug(
        input.slug,
        existing.targetType,
        id,
      );
      if (conflict) {
        throw new AppError('Another category already uses this slug.', 409, 'SLUG_EXISTS');
      }
    }

    if (input.parentId === id) {
      throw new AppError('A category cannot be its own parent.', 400, 'INVALID_PARENT_CATEGORY');
    }

    const updated = await taxonomyRepository.updateCategory(id, input);

    await auditService.log({
      userId: actorUserId,
      action: 'CATEGORY_UPDATED',
      entityType: 'Category',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapCategory(updated);
  }

  async reorderCategories(orderedIds: string[]): Promise<void> {
    await taxonomyRepository.reorderCategories(orderedIds);
  }

  async deleteCategory(
    actorUserId: string,
    id: string,
    reassignToCategoryId: string | undefined,
    meta: RequestMeta,
  ): Promise<void> {
    const existing = await taxonomyRepository.findCategoryById(id);
    if (!existing) {
      throw new AppError('Category not found.', 404, 'CATEGORY_NOT_FOUND');
    }

    const activeAssignments =
      existing._count.courses +
      existing._count.subCourses +
      existing._count.testSeries +
      existing._count.subTestSeries +
      existing._count.children;

    if (activeAssignments > 0) {
      if (!reassignToCategoryId || reassignToCategoryId === id) {
        throw new AppError(
          'Category is actively assigned to courses, test series, or subcategories. Provide a reassignment category first.',
          400,
          'CATEGORY_IN_USE',
        );
      }

      const target = await taxonomyRepository.findCategoryById(reassignToCategoryId);
      if (!target || target.targetType !== existing.targetType) {
        throw new AppError(
          'Reassignment target category is invalid or has a different type.',
          400,
          'INVALID_REASSIGNMENT_CATEGORY',
        );
      }
    }

    await taxonomyRepository.softDeleteCategory(id, reassignToCategoryId);

    await auditService.log({
      userId: actorUserId,
      action: 'CATEGORY_DELETED',
      entityType: 'Category',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { reassignToCategoryId: reassignToCategoryId ?? null },
    });
  }

  async listSubjects(includeInactive = false): Promise<SubjectSummary[]> {
    const rows = await taxonomyRepository.listSubjects(includeInactive);
    return rows.map((s) => ({
      id: s.id,
      name: s.name,
      slug: s.slug,
      description: s.description,
      isActive: s.isActive,
      topics: s.topics.map((t) => ({
        id: t.id,
        subjectId: t.subjectId,
        name: t.name,
        slug: t.slug,
        description: t.description,
        isActive: t.isActive,
      })),
    }));
  }

  async createSubject(
    actorUserId: string,
    input: { name: string; slug: string; description?: string | null; isActive: boolean },
    meta: RequestMeta,
  ): Promise<SubjectSummary> {
    const existing = await taxonomyRepository.findSubjectBySlug(input.slug);
    if (existing) {
      throw new AppError('A subject with this slug already exists.', 409, 'SLUG_EXISTS');
    }
    const created = await taxonomyRepository.createSubject({
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
      isActive: input.isActive,
    });
    await auditService.log({
      userId: actorUserId,
      action: 'SUBJECT_CREATED',
      entityType: 'Subject',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return {
      id: created.id,
      name: created.name,
      slug: created.slug,
      description: created.description,
      isActive: created.isActive,
      topics: [],
    };
  }

  async updateSubject(
    actorUserId: string,
    id: string,
    input: Partial<{ name: string; slug: string; description: string | null; isActive: boolean }>,
    meta: RequestMeta,
  ): Promise<SubjectSummary> {
    const existing = await taxonomyRepository.findSubjectById(id);
    if (!existing) {
      throw new AppError('Subject not found.', 404, 'SUBJECT_NOT_FOUND');
    }
    if (input.slug && input.slug !== existing.slug) {
      const conflict = await taxonomyRepository.findSubjectBySlug(input.slug, id);
      if (conflict) {
        throw new AppError('Another subject already uses this slug.', 409, 'SLUG_EXISTS');
      }
    }
    const updated = await taxonomyRepository.updateSubject(id, input);
    await auditService.log({
      userId: actorUserId,
      action: 'SUBJECT_UPDATED',
      entityType: 'Subject',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
    return {
      id: updated.id,
      name: updated.name,
      slug: updated.slug,
      description: updated.description,
      isActive: updated.isActive,
      topics: updated.topics.map((t) => ({
        id: t.id,
        subjectId: t.subjectId,
        name: t.name,
        slug: t.slug,
        description: t.description,
        isActive: t.isActive,
      })),
    };
  }

  async deleteSubject(actorUserId: string, id: string, meta: RequestMeta): Promise<void> {
    const existing = await taxonomyRepository.findSubjectById(id);
    if (!existing) throw new AppError('Subject not found.', 404, 'SUBJECT_NOT_FOUND');
    await taxonomyRepository.softDeleteSubject(id);
    await auditService.log({
      userId: actorUserId,
      action: 'SUBJECT_DELETED',
      entityType: 'Subject',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async createTopic(
    actorUserId: string,
    input: {
      subjectId: string;
      name: string;
      slug: string;
      description?: string | null;
      isActive: boolean;
    },
    meta: RequestMeta,
  ): Promise<TopicSummary> {
    const subject = await taxonomyRepository.findSubjectById(input.subjectId);
    if (!subject) throw new AppError('Subject not found.', 404, 'SUBJECT_NOT_FOUND');

    const conflict = await taxonomyRepository.findTopicBySlug(input.subjectId, input.slug);
    if (conflict) {
      throw new AppError('A topic with this slug already exists in this subject.', 409, 'SLUG_EXISTS');
    }

    const created = await taxonomyRepository.createTopic({
      subjectId: input.subjectId,
      name: input.name,
      slug: input.slug,
      description: input.description ?? null,
      isActive: input.isActive,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'TOPIC_CREATED',
      entityType: 'Topic',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: created.id,
      subjectId: created.subjectId,
      name: created.name,
      slug: created.slug,
      description: created.description,
      isActive: created.isActive,
    };
  }

  async updateTopic(
    actorUserId: string,
    id: string,
    input: Partial<{ name: string; slug: string; description: string | null; isActive: boolean }>,
    meta: RequestMeta,
  ): Promise<TopicSummary> {
    const existing = await taxonomyRepository.findTopicById(id);
    if (!existing) throw new AppError('Topic not found.', 404, 'TOPIC_NOT_FOUND');

    if (input.slug && input.slug !== existing.slug) {
      const conflict = await taxonomyRepository.findTopicBySlug(existing.subjectId, input.slug, id);
      if (conflict) {
        throw new AppError('Another topic already uses this slug.', 409, 'SLUG_EXISTS');
      }
    }

    const updated = await taxonomyRepository.updateTopic(id, input);
    await auditService.log({
      userId: actorUserId,
      action: 'TOPIC_UPDATED',
      entityType: 'Topic',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      id: updated.id,
      subjectId: updated.subjectId,
      name: updated.name,
      slug: updated.slug,
      description: updated.description,
      isActive: updated.isActive,
    };
  }

  async deleteTopic(actorUserId: string, id: string, meta: RequestMeta): Promise<void> {
    const existing = await taxonomyRepository.findTopicById(id);
    if (!existing) throw new AppError('Topic not found.', 404, 'TOPIC_NOT_FOUND');
    await taxonomyRepository.softDeleteTopic(id);
    await auditService.log({
      userId: actorUserId,
      action: 'TOPIC_DELETED',
      entityType: 'Topic',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }
}

export const taxonomyService = new TaxonomyService();
