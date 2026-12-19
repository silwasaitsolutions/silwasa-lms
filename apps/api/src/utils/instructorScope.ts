import { ROLE_CODES, type AuthUser } from '@lms/shared';
import { AppError } from '../middleware/errorHandler.js';
import { instructorRepository } from '../repositories/instructor.repository.js';

export function isPrivilegedAdmin(user: AuthUser): boolean {
  return (
    user.roles.includes(ROLE_CODES.SUPER_ADMIN) || user.roles.includes(ROLE_CODES.ADMIN)
  );
}

/**
 * Returns the InstructorProfile.id when the authenticated user is scoped strictly
 * to the Instructor role, or undefined when the actor has Admin/Super Admin privileges.
 */
export async function resolveInstructorScope(user: AuthUser): Promise<string | undefined> {
  if (isPrivilegedAdmin(user)) {
    return undefined;
  }
  if (!user.roles.includes(ROLE_CODES.INSTRUCTOR)) {
    return undefined;
  }
  const profile = await instructorRepository.findByUserId(user.id);
  if (!profile) {
    throw new AppError('Instructor profile is not configured for your account.', 403, 'FORBIDDEN');
  }
  return profile.id;
}

export async function assertInstructorResourceAccess(
  user: AuthUser,
  ownerInstructorId: string | null | undefined,
  resourceLabel = 'resource',
): Promise<void> {
  const scopedId = await resolveInstructorScope(user);
  if (scopedId && scopedId !== ownerInstructorId) {
    throw new AppError(
      `You can only manage your own assigned ${resourceLabel}.`,
      403,
      'FORBIDDEN',
    );
  }
}
