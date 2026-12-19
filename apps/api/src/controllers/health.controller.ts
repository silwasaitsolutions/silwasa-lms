import type { NextFunction, Request, Response } from 'express';
import { healthService } from '../services/health.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getHealthController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const status = await healthService.getHealth();
    const statusCode = status.status === 'ok' ? 200 : 503;
    sendSuccess(res, status, { statusCode });
  } catch (error) {
    next(error);
  }
}
