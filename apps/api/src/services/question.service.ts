import type { PaginationMeta, QuestionSummary } from '@lms/shared';
import type { Prisma, QuestionDifficulty, QuestionType } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { questionRepository, type QuestionRecord } from '../repositories/question.repository.js';
import { parseCsv, serializeCsv } from '../utils/csv.js';
import { validateQuestionAnswerKey } from '../utils/examEvaluator.js';
import { auditService } from './audit.service.js';
import type { RequestMeta } from './auth.service.js';

export function mapQuestionSummary(q: QuestionRecord, includeAnswer = true): QuestionSummary {
  return {
    id: q.id,
    subjectId: q.subjectId,
    subjectName: q.subject?.name ?? null,
    topicId: q.topicId,
    topicName: q.topic?.name ?? null,
    questionType: q.questionType,
    difficulty: q.difficulty,
    questionText: q.questionText,
    imageUrl: q.imageUrl,
    passageText: q.passageText,
    ...(includeAnswer
      ? {
          correctAnswer: q.correctAnswer,
          explanation: q.explanation,
        }
      : {}),
    marks: Number(q.marks),
    negativeMarks: Number(q.negativeMarks),
    language: q.language,
    isActive: q.isActive,
    tags: q.tags.map((t) => t.tag.name),
    options: q.options.map((o) => ({
      id: o.id,
      optionKey: o.optionKey,
      optionText: o.optionText,
      imageUrl: o.imageUrl,
      displayOrder: o.displayOrder,
      ...(includeAnswer ? { isCorrect: o.isCorrect } : {}),
    })),
    createdAt: q.createdAt.toISOString(),
  };
}

export class QuestionService {
  async listQuestions(query: {
    page: number;
    limit: number;
    search?: string;
    subjectId?: string;
    topicId?: string;
    questionType?: QuestionType;
    difficulty?: QuestionDifficulty;
    sortOrder: 'asc' | 'desc';
  }): Promise<{ questions: QuestionSummary[]; meta: PaginationMeta }> {
    const { items, total } = await questionRepository.listQuestions(query);
    return {
      questions: items.map((q) => mapQuestionSummary(q, true)),
      meta: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / query.limit)),
      },
    };
  }

  async createQuestion(
    actorUserId: string,
    input: {
      subjectId?: string | null;
      topicId?: string | null;
      questionType: QuestionType;
      difficulty: QuestionDifficulty;
      questionText: string;
      imageUrl?: string | null;
      passageText?: string | null;
      options: Array<{
        optionKey: string;
        optionText: string;
        imageUrl?: string | null;
        isCorrect: boolean;
        displayOrder: number;
      }>;
      correctAnswer: unknown;
      explanation?: string | null;
      marks: number;
      negativeMarks: number;
      language: string;
      isActive: boolean;
      tags: string[];
    },
    meta: RequestMeta,
  ): Promise<QuestionSummary> {
    const validatedAnswer = validateQuestionAnswerKey(
      input.questionType,
      input.options,
      input.correctAnswer,
    );

    const created = await questionRepository.createQuestion({
      subjectId: input.subjectId ?? null,
      topicId: input.topicId ?? null,
      questionType: input.questionType,
      difficulty: input.difficulty,
      questionText: input.questionText,
      imageUrl: input.imageUrl ?? null,
      passageText: input.passageText ?? null,
      correctAnswer: validatedAnswer as Prisma.InputJsonValue,
      explanation: input.explanation ?? null,
      marks: input.marks,
      negativeMarks: input.negativeMarks,
      language: input.language,
      isActive: input.isActive,
      options: input.options,
      tagNames: input.tags,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'QUESTION_CREATED',
      entityType: 'Question',
      entityId: created.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapQuestionSummary(created, true);
  }

  async updateQuestion(
    actorUserId: string,
    id: string,
    input: Partial<{
      subjectId: string | null;
      topicId: string | null;
      questionType: QuestionType;
      difficulty: QuestionDifficulty;
      questionText: string;
      imageUrl: string | null;
      passageText: string | null;
      options: Array<{
        optionKey: string;
        optionText: string;
        imageUrl?: string | null;
        isCorrect: boolean;
        displayOrder: number;
      }>;
      correctAnswer: unknown;
      explanation: string | null;
      marks: number;
      negativeMarks: number;
      language: string;
      isActive: boolean;
      tags: string[];
    }>,
    meta: RequestMeta,
  ): Promise<QuestionSummary> {
    const existing = await questionRepository.findById(id);
    if (!existing) throw new AppError('Question not found.', 404, 'QUESTION_NOT_FOUND');

    const nextType = input.questionType ?? existing.questionType;
    const nextOptions =
      input.options ??
      existing.options.map((o) => ({
        optionKey: o.optionKey,
        optionText: o.optionText,
        imageUrl: o.imageUrl,
        isCorrect: o.isCorrect,
        displayOrder: o.displayOrder,
      }));
    const nextAnswer =
      input.correctAnswer !== undefined ? input.correctAnswer : existing.correctAnswer;

    const validatedAnswer = validateQuestionAnswerKey(nextType, nextOptions, nextAnswer);

    const updated = await questionRepository.updateQuestion(id, {
      ...input,
      correctAnswer: validatedAnswer as Prisma.InputJsonValue,
      tagNames: input.tags,
    });

    await auditService.log({
      userId: actorUserId,
      action: 'QUESTION_UPDATED',
      entityType: 'Question',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return mapQuestionSummary(updated, true);
  }

  async deleteQuestion(actorUserId: string, id: string, meta: RequestMeta): Promise<void> {
    const existing = await questionRepository.findById(id);
    if (!existing) throw new AppError('Question not found.', 404, 'QUESTION_NOT_FOUND');
    await questionRepository.softDeleteQuestion(id);
    await auditService.log({
      userId: actorUserId,
      action: 'QUESTION_DELETED',
      entityType: 'Question',
      entityId: id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });
  }

  async importCsv(
    actorUserId: string,
    csvText: string,
    defaultSubjectId: string | undefined,
    meta: RequestMeta,
  ): Promise<{ importedCount: number; errors: Array<{ row: number; message: string }> }> {
    const rows = parseCsv(csvText);
    if (rows.length === 0) {
      throw new AppError('CSV file contains no data rows.', 400, 'EMPTY_CSV');
    }

    let importedCount = 0;
    const errors: Array<{ row: number; message: string }> = [];

    for (let i = 0; i < rows.length; i += 1) {
      const row = rows[i]!;
      const rowNum = i + 2;
      try {
        const questionType = (row.questionType || 'SINGLE_MCQ').toUpperCase() as QuestionType;
        const difficulty = (row.difficulty || 'MEDIUM').toUpperCase() as QuestionDifficulty;
        const questionText = row.questionText || '';
        if (!questionText) {
          throw new Error('questionText is required');
        }

        const options: Array<{
          optionKey: string;
          optionText: string;
          isCorrect: boolean;
          displayOrder: number;
        }> = [];
        for (const [idx, key] of ['A', 'B', 'C', 'D'].entries()) {
          const text = row[`option${key}`];
          if (text) {
            options.push({
              optionKey: key,
              optionText: text,
              isCorrect: false,
              displayOrder: idx,
            });
          }
        }

        let rawAnswer: unknown;
        const answerCell = row.correctAnswer || '';
        if (questionType === 'SINGLE_MCQ' || questionType === 'PASSAGE_BASED') {
          rawAnswer = { key: answerCell.trim() };
          for (const opt of options) opt.isCorrect = opt.optionKey === answerCell.trim();
        } else if (questionType === 'MULTI_MCQ') {
          const keys = answerCell
            .split('|')
            .map((k) => k.trim())
            .filter(Boolean);
          rawAnswer = { keys };
          for (const opt of options) opt.isCorrect = keys.includes(opt.optionKey);
        } else if (questionType === 'TRUE_FALSE') {
          rawAnswer = { value: answerCell.trim().toLowerCase() === 'true' };
        } else if (questionType === 'FILL_BLANK') {
          rawAnswer = {
            accepted: answerCell
              .split('|')
              .map((s) => s.trim())
              .filter(Boolean),
          };
        } else if (questionType === 'NUMERICAL') {
          rawAnswer = { value: Number(answerCell), tolerance: 0 };
        } else {
          rawAnswer = JSON.parse(answerCell);
        }

        const validatedAnswer = validateQuestionAnswerKey(questionType, options, rawAnswer);

        await questionRepository.createQuestion({
          subjectId: row.subjectId || defaultSubjectId || null,
          topicId: row.topicId || null,
          questionType,
          difficulty: ['EASY', 'MEDIUM', 'HARD'].includes(difficulty) ? difficulty : 'MEDIUM',
          questionText,
          imageUrl: null,
          passageText: row.passageText || null,
          correctAnswer: validatedAnswer as Prisma.InputJsonValue,
          explanation: row.explanation || null,
          marks: Number(row.marks || 1),
          negativeMarks: Number(row.negativeMarks || 0),
          language: row.language || 'English',
          isActive: true,
          options,
          tagNames: (row.tags || '')
            .split('|')
            .map((t) => t.trim())
            .filter(Boolean),
        });

        importedCount += 1;
      } catch (err) {
        errors.push({
          row: rowNum,
          message: err instanceof Error ? err.message : 'Invalid row',
        });
      }
    }

    await auditService.log({
      userId: actorUserId,
      action: 'QUESTIONS_CSV_IMPORTED',
      entityType: 'Question',
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { importedCount, errorCount: errors.length },
    });

    return { importedCount, errors };
  }

  async exportCsv(): Promise<string> {
    const items = await questionRepository.exportQuestionsForCsv();
    const headers = [
      'id',
      'questionType',
      'difficulty',
      'subjectName',
      'topicName',
      'questionText',
      'optionA',
      'optionB',
      'optionC',
      'optionD',
      'correctAnswer',
      'explanation',
      'marks',
      'negativeMarks',
      'language',
    ];

    const rows = items.map((q) => {
      const optMap = new Map(q.options.map((o) => [o.optionKey, o.optionText]));
      return {
        id: q.id,
        questionType: q.questionType,
        difficulty: q.difficulty,
        subjectName: q.subject?.name ?? '',
        topicName: q.topic?.name ?? '',
        questionText: q.questionText,
        optionA: optMap.get('A') ?? '',
        optionB: optMap.get('B') ?? '',
        optionC: optMap.get('C') ?? '',
        optionD: optMap.get('D') ?? '',
        correctAnswer: JSON.stringify(q.correctAnswer),
        explanation: q.explanation ?? '',
        marks: Number(q.marks),
        negativeMarks: Number(q.negativeMarks),
        language: q.language,
      };
    });

    return serializeCsv(headers, rows);
  }
}

export const questionService = new QuestionService();
