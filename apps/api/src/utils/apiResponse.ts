import type { Response } from 'express';
import type { ApiErrorResponse, ApiSuccessResponse, PaginationMeta } from '@lms/shared';

export function sendSuccess<T>(
  res: Response,
  data: T,
  options?: {
    statusCode?: number;
    message?: string;
    meta?: PaginationMeta;
  },
): Response<ApiSuccessResponse<T>> {
  const statusCode = options?.statusCode ?? 200;
  const payload: ApiSuccessResponse<T> = {
    success: true,
    data,
    ...(options?.message ? { message: options.message } : {}),
    ...(options?.meta ? { meta: options.meta } : {}),
    ...(res.locals.requestId ? { requestId: String(res.locals.requestId) } : {}),
  };
  return res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  statusCode: number,
  message: string,
  code: string,
  details?: ApiErrorResponse['details'],
): Response<ApiErrorResponse> {
  const payload: ApiErrorResponse = {
    success: false,
    message,
    code,
    ...(details ? { details } : {}),
    ...(res.locals.requestId ? { requestId: String(res.locals.requestId) } : {}),
  };
  return res.status(statusCode).json(payload);
}
