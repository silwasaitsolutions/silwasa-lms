import { describe, expect, it } from 'vitest';
import {
  createRoleSchema,
  paginationQuerySchema,
  registerStudentSchema,
  ROLE_CODES,
} from '../src/index.js';

describe('@lms/shared schemas and constants', () => {
  it('parses pagination query defaults cleanly', () => {
    const parsed = paginationQuerySchema.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(20);
    expect(parsed.sortOrder).toBe('desc');
  });

  it('caps pagination limit at 100', () => {
    expect(() => paginationQuerySchema.parse({ limit: 500 })).toThrow();
  });

  it('exposes expected RBAC role codes', () => {
    expect(ROLE_CODES.SUPER_ADMIN).toBe('SUPER_ADMIN');
    expect(ROLE_CODES.STUDENT).toBe('STUDENT');
  });

  it('validates student registration payload and rejects mismatched passwords', () => {
    const valid = registerStudentSchema.parse({
      fullName: 'Aarav Sharma',
      email: 'AARAV@example.com',
      phone: '+91 9876543210',
      password: 'Password1',
      confirmPassword: 'Password1',
      classGrade: 'Class 12',
      academicSession: '2026-27',
      board: 'CBSE',
      termsAccepted: true,
    });
    expect(valid.email).toBe('aarav@example.com');

    expect(() =>
      registerStudentSchema.parse({
        fullName: 'Aarav Sharma',
        email: 'aarav@example.com',
        phone: '+91 9876543210',
        password: 'Password1',
        confirmPassword: 'Password2',
        classGrade: 'Class 12',
        academicSession: '2026-27',
        board: 'CBSE',
        termsAccepted: true,
      }),
    ).toThrow();
  });

  it('normalizes role code to uppercase', () => {
    const role = createRoleSchema.parse({
      code: 'content_editor',
      name: 'Content Editor',
      permissionCodes: ['cms:pages:manage'],
    });
    expect(role.code).toBe('CONTENT_EDITOR');
  });
});
