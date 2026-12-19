import type { Prisma, QuestionDifficulty, QuestionType } from '@prisma/client';
import { prisma } from '../config/database.js';

const questionInclude = {
  subject: { select: { id: true, name: true } },
  topic: { select: { id: true, name: true } },
  options: { orderBy: { displayOrder: 'asc' } },
  tags: { include: { tag: true } },
} satisfies Prisma.QuestionInclude;

export type QuestionRecord = Prisma.QuestionGetPayload<{ include: typeof questionInclude }>;

export class QuestionRepository {
  async listQuestions(params: {
    page: number;
    limit: number;
    search?: string;
    subjectId?: string;
    topicId?: string;
    questionType?: QuestionType;
    difficulty?: QuestionDifficulty;
    sortOrder: 'asc' | 'desc';
  }) {
    const where: Prisma.QuestionWhereInput = {
      deletedAt: null,
      ...(params.subjectId ? { subjectId: params.subjectId } : {}),
      ...(params.topicId ? { topicId: params.topicId } : {}),
      ...(params.questionType ? { questionType: params.questionType } : {}),
      ...(params.difficulty ? { difficulty: params.difficulty } : {}),
      ...(params.search
        ? {
            OR: [
              { questionText: { contains: params.search } },
              { explanation: { contains: params.search } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      prisma.question.findMany({
        where,
        include: questionInclude,
        orderBy: { createdAt: params.sortOrder },
        skip: (params.page - 1) * params.limit,
        take: params.limit,
      }),
      prisma.question.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id: string): Promise<QuestionRecord | null> {
    return prisma.question.findFirst({
      where: { id, deletedAt: null },
      include: questionInclude,
    });
  }

  async createQuestion(input: {
    subjectId: string | null;
    topicId: string | null;
    questionType: QuestionType;
    difficulty: QuestionDifficulty;
    questionText: string;
    imageUrl: string | null;
    passageText: string | null;
    correctAnswer: Prisma.InputJsonValue;
    explanation: string | null;
    marks: number;
    negativeMarks: number;
    language: string;
    isActive: boolean;
    options: Array<{
      optionKey: string;
      optionText: string;
      imageUrl?: string | null;
      isCorrect: boolean;
      displayOrder: number;
    }>;
    tagNames: string[];
  }): Promise<QuestionRecord> {
    return prisma.$transaction(async (tx) => {
      const tagIds: string[] = [];
      for (const rawName of input.tagNames) {
        const name = rawName.trim();
        if (!name) continue;
        const slug = name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '');
        if (!slug) continue;
        const tag = await tx.questionTag.upsert({
          where: { slug },
          update: {},
          create: { name, slug },
        });
        tagIds.push(tag.id);
      }

      return tx.question.create({
        data: {
          subjectId: input.subjectId,
          topicId: input.topicId,
          questionType: input.questionType,
          difficulty: input.difficulty,
          questionText: input.questionText,
          imageUrl: input.imageUrl,
          passageText: input.passageText,
          correctAnswer: input.correctAnswer,
          explanation: input.explanation,
          marks: input.marks,
          negativeMarks: input.negativeMarks,
          language: input.language,
          isActive: input.isActive,
          options: {
            create: input.options.map((o, idx) => ({
              optionKey: o.optionKey,
              optionText: o.optionText,
              imageUrl: o.imageUrl ?? null,
              isCorrect: o.isCorrect,
              displayOrder: o.displayOrder ?? idx,
            })),
          },
          tags: {
            create: tagIds.map((tagId) => ({ tagId })),
          },
        },
        include: questionInclude,
      });
    });
  }

  async updateQuestion(
    id: string,
    input: {
      subjectId?: string | null;
      topicId?: string | null;
      questionType?: QuestionType;
      difficulty?: QuestionDifficulty;
      questionText?: string;
      imageUrl?: string | null;
      passageText?: string | null;
      correctAnswer?: Prisma.InputJsonValue;
      explanation?: string | null;
      marks?: number;
      negativeMarks?: number;
      language?: string;
      isActive?: boolean;
      options?: Array<{
        optionKey: string;
        optionText: string;
        imageUrl?: string | null;
        isCorrect: boolean;
        displayOrder: number;
      }>;
      tagNames?: string[];
    },
  ): Promise<QuestionRecord> {
    return prisma.$transaction(async (tx) => {
      if (input.options !== undefined) {
        await tx.questionOption.deleteMany({ where: { questionId: id } });
        if (input.options.length > 0) {
          await tx.questionOption.createMany({
            data: input.options.map((o, idx) => ({
              questionId: id,
              optionKey: o.optionKey,
              optionText: o.optionText,
              imageUrl: o.imageUrl ?? null,
              isCorrect: o.isCorrect,
              displayOrder: o.displayOrder ?? idx,
            })),
          });
        }
      }

      if (input.tagNames !== undefined) {
        await tx.questionTagMap.deleteMany({ where: { questionId: id } });
        for (const rawName of input.tagNames) {
          const name = rawName.trim();
          if (!name) continue;
          const slug = name
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-+|-+$/g, '');
          if (!slug) continue;
          const tag = await tx.questionTag.upsert({
            where: { slug },
            update: {},
            create: { name, slug },
          });
          await tx.questionTagMap.create({
            data: { questionId: id, tagId: tag.id },
          });
        }
      }

      return tx.question.update({
        where: { id },
        data: {
          ...(input.subjectId !== undefined ? { subjectId: input.subjectId } : {}),
          ...(input.topicId !== undefined ? { topicId: input.topicId } : {}),
          ...(input.questionType !== undefined ? { questionType: input.questionType } : {}),
          ...(input.difficulty !== undefined ? { difficulty: input.difficulty } : {}),
          ...(input.questionText !== undefined ? { questionText: input.questionText } : {}),
          ...(input.imageUrl !== undefined ? { imageUrl: input.imageUrl } : {}),
          ...(input.passageText !== undefined ? { passageText: input.passageText } : {}),
          ...(input.correctAnswer !== undefined ? { correctAnswer: input.correctAnswer } : {}),
          ...(input.explanation !== undefined ? { explanation: input.explanation } : {}),
          ...(input.marks !== undefined ? { marks: input.marks } : {}),
          ...(input.negativeMarks !== undefined ? { negativeMarks: input.negativeMarks } : {}),
          ...(input.language !== undefined ? { language: input.language } : {}),
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
        include: questionInclude,
      });
    });
  }

  async softDeleteQuestion(id: string): Promise<void> {
    await prisma.question.update({
      where: { id },
      data: { deletedAt: new Date(), isActive: false },
    });
  }

  async exportQuestionsForCsv() {
    return prisma.question.findMany({
      where: { deletedAt: null },
      include: questionInclude,
      orderBy: { createdAt: 'desc' },
      take: 5000,
    });
  }
}

export const questionRepository = new QuestionRepository();
