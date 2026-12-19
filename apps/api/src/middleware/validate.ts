import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';

type ValidationTarget = 'body' | 'query' | 'params';

export function validateRequest(schema: ZodSchema, target: ValidationTarget = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req[target]);
    if (!parsed.success) {
      next(parsed.error);
      return;
    }
    if (target === 'body') {
      req.body = parsed.data;
    } else if (target === 'query') {
      req.query = parsed.data as Request['query'];
    } else {
      req.params = parsed.data as Request['params'];
    }
    next();
  };
}
