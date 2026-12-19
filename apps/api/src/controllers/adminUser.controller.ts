import type { NextFunction, Request, Response } from 'express';
import type { UserStatus } from '@prisma/client';
import { AppError } from '../middleware/errorHandler.js';
import { extractRequestContext } from '../services/audit.service.js';
import { adminUserService } from '../services/adminUser.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function listUsersController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const q = req.query as unknown as {
      page: number;
      limit: number;
      search?: string;
      status?: UserStatus;
      roleCode?: string;
      sortBy?: string;
      sortOrder: 'asc' | 'desc';
    };
    const result = await adminUserService.listUsers(q);
    sendSuccess(res, result.users, { meta: result.meta });
  } catch (error) {
    next(error);
  }
}

export async function createUserController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const created = await adminUserService.createUser(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, created, { statusCode: 201, message: 'User created successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function updateUserController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const updated = await adminUserService.updateUser(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, updated, { message: 'User updated successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteUserController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await adminUserService.deleteUser(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'User deleted successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function listPermissionsController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const permissions = await adminUserService.listPermissions();
    sendSuccess(res, permissions);
  } catch (error) {
    next(error);
  }
}

export async function listRolesController(
  _req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const roles = await adminUserService.listRoles();
    sendSuccess(res, roles);
  } catch (error) {
    next(error);
  }
}

export async function createRoleController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const role = await adminUserService.createRole(
      req.auth.user.id,
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, role, { statusCode: 201, message: 'Role created successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function updateRoleController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    const role = await adminUserService.updateRole(
      req.auth.user.id,
      String(req.params.id),
      req.body,
      extractRequestContext(req),
    );
    sendSuccess(res, role, { message: 'Role updated successfully.' });
  } catch (error) {
    next(error);
  }
}

export async function deleteRoleController(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    if (!req.auth) throw new AppError('Unauthorized', 401, 'UNAUTHORIZED');
    await adminUserService.deleteRole(
      req.auth.user.id,
      String(req.params.id),
      extractRequestContext(req),
    );
    sendSuccess(res, { deleted: true }, { message: 'Role deleted successfully.' });
  } catch (error) {
    next(error);
  }
}
