import type { NextFunction, Request, Response } from 'express';
import { dashboardService } from '../services/dashboard.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function getAdminDashboardOverviewController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const overview = await dashboardService.getOverview();
    sendSuccess(res, overview);
  } catch (error) {
    next(error);
  }
}
