export type PlatformModuleName =
  | 'auth'
  | 'cms'
  | 'courses'
  | 'test-series'
  | 'payments'
  | 'email'
  | 'notifications'
  | 'reports'
  | 'settings';

export const REGISTERED_MODULES: readonly PlatformModuleName[] = [
  'auth',
  'cms',
  'courses',
  'test-series',
  'payments',
  'email',
  'notifications',
  'reports',
  'settings',
];
