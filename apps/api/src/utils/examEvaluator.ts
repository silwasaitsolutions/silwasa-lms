import type { QuestionType } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';

export type QuestionOptionValidationInput = {
  optionKey: string;
  optionText: string;
  isCorrect?: boolean;
};

export function validateQuestionAnswerKey(
  questionType: QuestionType,
  options: QuestionOptionValidationInput[],
  rawCorrectAnswer: unknown,
): Record<string, unknown> {
  if (typeof rawCorrectAnswer !== 'object' || rawCorrectAnswer === null || Array.isArray(rawCorrectAnswer)) {
    throw new AppError('correctAnswer must be a structured JSON object.', 400, 'INVALID_ANSWER_KEY');
  }

  const answerObj = rawCorrectAnswer as Record<string, unknown>;
  const optionKeys = new Set(options.map((o) => o.optionKey.trim()));

  if (questionType === 'SINGLE_MCQ' || questionType === 'PASSAGE_BASED') {
    if (options.length < 2) {
      throw new AppError('MCQ questions require at least 2 options.', 400, 'INVALID_OPTIONS');
    }
    const key = typeof answerObj.key === 'string' ? answerObj.key.trim() : '';
    if (!key || !optionKeys.has(key)) {
      throw new AppError(
        'correctAnswer.key must match one of the provided option keys.',
        400,
        'INVALID_ANSWER_KEY',
      );
    }
    return { key };
  }

  if (questionType === 'MULTI_MCQ') {
    if (options.length < 2) {
      throw new AppError('Multiple-correct MCQ requires at least 2 options.', 400, 'INVALID_OPTIONS');
    }
    const keys = Array.isArray(answerObj.keys)
      ? answerObj.keys.filter((k): k is string => typeof k === 'string' && optionKeys.has(k.trim()))
      : [];
    const uniqueKeys = Array.from(new Set(keys.map((k) => k.trim())));
    if (uniqueKeys.length === 0) {
      throw new AppError(
        'correctAnswer.keys must include at least one valid option key.',
        400,
        'INVALID_ANSWER_KEY',
      );
    }
    return { keys: uniqueKeys.sort() };
  }

  if (questionType === 'TRUE_FALSE') {
    if (typeof answerObj.value !== 'boolean') {
      throw new AppError(
        'True/False correctAnswer.value must be a boolean.',
        400,
        'INVALID_ANSWER_KEY',
      );
    }
    return { value: answerObj.value };
  }

  if (questionType === 'FILL_BLANK') {
    const accepted = Array.isArray(answerObj.accepted)
      ? answerObj.accepted
          .filter((item): item is string => typeof item === 'string')
          .map((s) => s.trim())
          .filter(Boolean)
      : [];
    if (accepted.length === 0) {
      throw new AppError(
        'Fill-in-the-blanks requires at least one accepted answer string.',
        400,
        'INVALID_ANSWER_KEY',
      );
    }
    return {
      accepted,
      caseSensitive: Boolean(answerObj.caseSensitive),
    };
  }

  if (questionType === 'NUMERICAL') {
    const val = Number(answerObj.value);
    const tol = answerObj.tolerance !== undefined ? Number(answerObj.tolerance) : 0;
    if (Number.isNaN(val) || !Number.isFinite(val) || Number.isNaN(tol) || tol < 0) {
      throw new AppError(
        'Numerical question requires a finite numeric value and non-negative tolerance.',
        400,
        'INVALID_ANSWER_KEY',
      );
    }
    return { value: val, tolerance: tol };
  }

  if (questionType === 'MATCH_FOLLOWING') {
    const pairs = Array.isArray(answerObj.pairs)
      ? answerObj.pairs.filter(
          (p): p is { left: string; right: string } =>
            typeof p === 'object' &&
            p !== null &&
            typeof (p as Record<string, unknown>).left === 'string' &&
            typeof (p as Record<string, unknown>).right === 'string',
        )
      : [];
    if (pairs.length === 0) {
      throw new AppError(
        'Match-the-following requires at least one { left, right } pair.',
        400,
        'INVALID_ANSWER_KEY',
      );
    }
    return {
      pairs: pairs.map((p) => ({ left: p.left.trim(), right: p.right.trim() })),
    };
  }

  throw new AppError(`Unsupported question type: ${questionType}`, 400, 'INVALID_QUESTION_TYPE');
}

export function isAnswerUnattempted(selectedAnswer: unknown): boolean {
  if (selectedAnswer === null || selectedAnswer === undefined) return true;
  if (typeof selectedAnswer === 'string') return selectedAnswer.trim().length === 0;
  if (Array.isArray(selectedAnswer)) return selectedAnswer.length === 0;
  if (typeof selectedAnswer === 'object') {
    const obj = selectedAnswer as Record<string, unknown>;
    if ('key' in obj) return typeof obj.key !== 'string' || obj.key.trim().length === 0;
    if ('keys' in obj) return !Array.isArray(obj.keys) || obj.keys.length === 0;
    if ('value' in obj) return obj.value === null || obj.value === undefined || obj.value === '';
    if ('text' in obj) return typeof obj.text !== 'string' || obj.text.trim().length === 0;
    if ('pairs' in obj) return !Array.isArray(obj.pairs) || obj.pairs.length === 0;
    return Object.keys(obj).length === 0;
  }
  return false;
}

export function evaluateQuestionAnswer(
  questionType: QuestionType,
  correctAnswerRaw: unknown,
  selectedAnswerRaw: unknown,
  positiveMarks: number,
  negativeMarks: number,
): { attempted: boolean; isCorrect: boolean | null; marksAwarded: number } {
  if (isAnswerUnattempted(selectedAnswerRaw)) {
    return { attempted: false, isCorrect: null, marksAwarded: 0 };
  }

  const correctObj =
    typeof correctAnswerRaw === 'object' && correctAnswerRaw !== null
      ? (correctAnswerRaw as Record<string, unknown>)
      : {};

  let isCorrect = false;

  if (questionType === 'SINGLE_MCQ' || questionType === 'PASSAGE_BASED') {
    const expected = typeof correctObj.key === 'string' ? correctObj.key.trim() : '';
    const actual =
      typeof selectedAnswerRaw === 'object' && selectedAnswerRaw !== null
        ? String((selectedAnswerRaw as Record<string, unknown>).key ?? '').trim()
        : String(selectedAnswerRaw).trim();
    isCorrect = expected.length > 0 && expected === actual;
  } else if (questionType === 'MULTI_MCQ') {
    const expected = Array.isArray(correctObj.keys)
      ? Array.from(new Set(correctObj.keys.map((k) => String(k).trim()))).sort()
      : [];
    const actualRaw =
      typeof selectedAnswerRaw === 'object' && selectedAnswerRaw !== null
        ? (selectedAnswerRaw as Record<string, unknown>).keys
        : selectedAnswerRaw;
    const actual = Array.isArray(actualRaw)
      ? Array.from(new Set(actualRaw.map((k) => String(k).trim()))).sort()
      : [];
    isCorrect =
      expected.length > 0 &&
      expected.length === actual.length &&
      expected.every((val, idx) => val === actual[idx]);
  } else if (questionType === 'TRUE_FALSE') {
    const expected = correctObj.value;
    const actualVal =
      typeof selectedAnswerRaw === 'object' && selectedAnswerRaw !== null
        ? (selectedAnswerRaw as Record<string, unknown>).value
        : selectedAnswerRaw;
    const actual =
      typeof actualVal === 'boolean'
        ? actualVal
        : actualVal === 'true'
          ? true
          : actualVal === 'false'
            ? false
            : null;
    isCorrect = typeof expected === 'boolean' && actual === expected;
  } else if (questionType === 'FILL_BLANK') {
    const caseSensitive = Boolean(correctObj.caseSensitive);
    const accepted = Array.isArray(correctObj.accepted)
      ? correctObj.accepted.map((s) => (caseSensitive ? String(s).trim() : String(s).trim().toLowerCase()))
      : [];
    const rawText =
      typeof selectedAnswerRaw === 'object' && selectedAnswerRaw !== null
        ? String((selectedAnswerRaw as Record<string, unknown>).text ?? '')
        : String(selectedAnswerRaw);
    const normalized = caseSensitive ? rawText.trim() : rawText.trim().toLowerCase();
    isCorrect = normalized.length > 0 && accepted.includes(normalized);
  } else if (questionType === 'NUMERICAL') {
    const expected = Number(correctObj.value);
    const tolerance = Number(correctObj.tolerance ?? 0);
    const rawVal =
      typeof selectedAnswerRaw === 'object' && selectedAnswerRaw !== null
        ? (selectedAnswerRaw as Record<string, unknown>).value
        : selectedAnswerRaw;
    const actual = Number(rawVal);
    isCorrect = !Number.isNaN(actual) && Number.isFinite(actual) && Math.abs(actual - expected) <= tolerance;
  } else if (questionType === 'MATCH_FOLLOWING') {
    const expectedPairs = Array.isArray(correctObj.pairs)
      ? (correctObj.pairs as Array<{ left: string; right: string }>)
      : [];
    const actualPairsRaw =
      typeof selectedAnswerRaw === 'object' && selectedAnswerRaw !== null
        ? (selectedAnswerRaw as Record<string, unknown>).pairs
        : [];
    const actualMap = new Map<string, string>();
    if (Array.isArray(actualPairsRaw)) {
      for (const p of actualPairsRaw) {
        if (typeof p === 'object' && p !== null) {
          const rec = p as Record<string, unknown>;
          actualMap.set(String(rec.left ?? '').trim(), String(rec.right ?? '').trim());
        }
      }
    }
    isCorrect =
      expectedPairs.length > 0 &&
      expectedPairs.every((p) => actualMap.get(p.left.trim()) === p.right.trim());
  }

  return {
    attempted: true,
    isCorrect,
    marksAwarded: isCorrect ? positiveMarks : -Math.abs(negativeMarks),
  };
}
