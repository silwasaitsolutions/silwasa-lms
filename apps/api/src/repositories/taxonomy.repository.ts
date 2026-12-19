import type { CategoryTargetType, Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';

export class TaxonomyRepository {
  async listCategories(params: { targetType?: CategoryTargetType; includeInactive: boolean }) {
    return prisma.category.findMany({
      where: {
        deletedAt: null,
        ...(params.targetType ? { targetType: params.targetType } : {}),
        ...(params.includeInactive ? {} : { isActive: true }),
      },
      include: {
        _count: {
          select: {
            courses: true,
            testSeries: true,
            children: true,
          },
        },
      },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
    });
  }

  async findCategoryById(id: string) {
    return prisma.category.findFirst({
      where: { id, deletedAt: null },
      include: {
        _count: {
          select: {
            courses: true,
            subCourses: true,
            testSeries: true,
            subTestSeries: true,
            children: true,
          },
        },
      },
    });
  }

  async findCategoryBySlug(slug: string, targetType: CategoryTargetType, excludeId?: string) {
    return prisma.category.findFirst({
      where: {
        slug,
        targetType,
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
  }

  async createCategory(data: Prisma.CategoryUncheckedCreateInput) {
    return prisma.category.create({
      data,
      include: {
        _count: { select: { courses: true, testSeries: true, children: true } },
      },
    });
  }

  async updateCategory(id: string, data: Prisma.CategoryUncheckedUpdateInput) {
    return prisma.category.update({
      where: { id },
      data,
      include: {
        _count: { select: { courses: true, testSeries: true, children: true } },
      },
    });
  }

  async reorderCategories(orderedIds: string[]): Promise<void> {
    await prisma.$transaction(
      orderedIds.map((id, idx) =>
        prisma.category.update({
          where: { id },
          data: { displayOrder: idx },
        }),
      ),
    );
  }

  async softDeleteCategory(id: string, reassignToCategoryId?: string): Promise<void> {
    await prisma.$transaction(async (tx) => {
      if (reassignToCategoryId) {
        await tx.category.updateMany({
          where: { parentId: id, deletedAt: null },
          data: { parentId: reassignToCategoryId },
        });
        await tx.course.updateMany({
          where: { categoryId: id },
          data: { categoryId: reassignToCategoryId },
        });
        await tx.course.updateMany({
          where: { subcategoryId: id },
          data: { subcategoryId: reassignToCategoryId },
        });
        await tx.testSeries.updateMany({
          where: { categoryId: id },
          data: { categoryId: reassignToCategoryId },
        });
        await tx.testSeries.updateMany({
          where: { subcategoryId: id },
          data: { subcategoryId: reassignToCategoryId },
        });
      }

      await tx.category.update({
        where: { id },
        data: { deletedAt: new Date(), isActive: false },
      });
    });
  }

  async listSubjects(includeInactive = false) {
    return prisma.subject.findMany({
      where: {
        deletedAt: null,
        ...(includeInactive ? {} : { isActive: true }),
      },
      include: {
        topics: {
          where: { deletedAt: null },
          orderBy: { name: 'asc' },
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async findSubjectById(id: string) {
    return prisma.subject.findFirst({
      where: { id, deletedAt: null },
      include: { topics: { where: { deletedAt: null } } },
    });
  }

  async findSubjectBySlug(slug: string, excludeId?: string) {
    return prisma.subject.findFirst({
      where: {
        slug,
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
  }

  async createSubject(data: Prisma.SubjectCreateInput) {
    return prisma.subject.create({
      data,
      include: { topics: true },
    });
  }

  async updateSubject(id: string, data: Prisma.SubjectUpdateInput) {
    return prisma.subject.update({
      where: { id },
      data,
      include: { topics: { where: { deletedAt: null } } },
    });
  }

  async softDeleteSubject(id: string): Promise<void> {
    await prisma.subject.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
  }

  async findTopicById(id: string) {
    return prisma.topic.findFirst({
      where: { id, deletedAt: null },
    });
  }

  async findTopicBySlug(subjectId: string, slug: string, excludeId?: string) {
    return prisma.topic.findFirst({
      where: {
        subjectId,
        slug,
        deletedAt: null,
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
  }

  async createTopic(data: Prisma.TopicUncheckedCreateInput) {
    return prisma.topic.create({ data });
  }

  async updateTopic(id: string, data: Prisma.TopicUncheckedUpdateInput) {
    return prisma.topic.update({ where: { id }, data });
  }

  async softDeleteTopic(id: string): Promise<void> {
    await prisma.topic.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
  }
}

export const taxonomyRepository = new TaxonomyRepository();
