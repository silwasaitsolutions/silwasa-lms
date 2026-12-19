import type { NextFunction, Request, Response } from 'express';
import type { DifficultyLevel, PricingType, PublishStatus } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { courseService } from '../services/course.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listAdminCoursesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      status?: PublishStatus;
      categoryId?: string;
      pricingType?: PricingType;
      difficulty?: DifficultyLevel;
      sortOrder: 'asc' | 'desc';
    };
    const result = await courseService.listAdminCourses(req.auth.user, q);
    sendSuccess(res, result.courses, { meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function getAdminCourseController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const course = await courseService.getAdminCourseById(req.auth.user, String(req.params.id));
    sendSuccess(res, course);
  } catch (error) {
    next(error);
  }
}

export async function createCourseController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await courseService.createCourse(
      req.auth.user,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'Course created.' });
  } catch (error) {
    next(error);
  }
}

export async function updateCourseController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await courseService.updateCourse(
      req.auth.user,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'Course updated.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteCourseController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await courseService.deleteCourse(
      req.auth.user,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Course deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function createModuleController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const mod = await courseService.createModule(
      req.auth.user,
      String(req.params.courseId),
      req.body,
    );
    sendSuccess(res, mod, { statusCode: 201, message: 'Module added.' });
  } catch (error) {
    next(error);
  }
}

export async function updateModuleController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const mod = await courseService.updateModule(
      req.auth.user,
      String(req.params.moduleId),
      req.body,
    );
    sendSuccess(res, mod, { message: 'Module updated.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteModuleController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await courseService.deleteModule(req.auth.user, String(req.params.moduleId));
    sendSuccess(res, { deleted: true }, { message: 'Module deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function reorderModulesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await courseService.reorderModules(
      req.auth.user,
      String(req.params.courseId),
      req.body.orderedIds,
    );
    sendSuccess(res, { reordered: true });
  } catch (error) {
    next(error);
  }
}

export async function createLessonController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const lesson = await courseService.createLesson(
      req.auth.user,
      String(req.params.moduleId),
      req.body,
    );
    sendSuccess(res, lesson, { statusCode: 201, message: 'Lesson added.' });
  } catch (error) {
    next(error);
  }
}

export async function updateLessonController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const lesson = await courseService.updateLesson(
      req.auth.user,
      String(req.params.lessonId),
      req.body,
    );
    sendSuccess(res, lesson, { message: 'Lesson updated.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteLessonController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await courseService.deleteLesson(req.auth.user, String(req.params.lessonId));
    sendSuccess(res, { deleted: true }, { message: 'Lesson deleted.' });
  } catch (error) {
    next(error);
  }
}

export async function reorderLessonsController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await courseService.reorderLessons(
      req.auth.user,
      String(req.params.moduleId),
      req.body.orderedIds,
    );
    sendSuccess(res, { reordered: true });
  } catch (error) {
    next(error);
  }
}

export async function addLessonResourceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const resource = await courseService.addLessonResource(
      req.auth.user,
      String(req.params.lessonId),
      req.body,
    );
    sendSuccess(res, resource, { statusCode: 201, message: 'Resource attached.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteLessonResourceController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await courseService.deleteLessonResource(req.auth.user, String(req.params.resourceId));
    sendSuccess(res, { deleted: true }, { message: 'Resource removed.' });
  } catch (error) {
    next(error);
  }
}

// Public Catalog
export async function listPublicCoursesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      categorySlug?: string;
      pricingType?: PricingType;
      difficulty?: DifficultyLevel;
      sortOrder: 'asc' | 'desc';
    };
    const result = await courseService.listPublicCourses(q);
    sendSuccess(res, result.courses, { meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function getPublicCourseBySlugController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const course = await courseService.getPublicCourseBySlug(String(req.params.slug));
    sendSuccess(res, course);
  } catch (error) {
    next(error);
  }
}

// Student Enrollments & Learning
export async function enrollFreeCourseController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const result = await courseService.enrollInFreeCourse(
      req.auth.user,
      String(req.params.courseId),
      extractRequestContext(req),
    );
    sendSuccess(res, result, {
      statusCode: result.alreadyEnrolled ? 200 : 201,
      message: result.alreadyEnrolled
        ? 'You are already enrolled in this course.'
        : 'Enrolled successfully!',
    });
  } catch (error) {
    next(error);
  }
}

export async function listStudentCoursesController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const courses = await courseService.listStudentCourses(req.auth.user.id);
    sendSuccess(res, courses);
  } catch (error) {
    next(error);
  }
}

export async function getStudentCoursePlayerController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const data = await courseService.getStudentCoursePlayer(
      req.auth.user.id,
      String(req.params.slug),
    );
    sendSuccess(res, data);
  } catch (error) {
    next(error);
  }
}

export async function updateStudentLessonProgressController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const result = await courseService.updateStudentLessonProgress(
      req.auth.user.id,
      String(req.params.courseId),
      String(req.params.lessonId),
      req.body,
    );
    sendSuccess(res, result, { message: 'Progress saved.' });
  } catch (error) {
    next(error);
  }
}
