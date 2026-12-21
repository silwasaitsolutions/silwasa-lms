export async function register(): Promise<void> {
  if (
    process.env.NEXT_RUNTIME === 'nodejs' &&
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PHASE !== 'phase-production-build' &&
    !process.argv.includes('build')
  ) {
    const { ensureEmbeddedApiRunning } = await import('@/lib/embeddedApi');
    const result = await ensureEmbeddedApiRunning();
    if (!result.ok && result.reason) {
      console.error(`[lms] Embedded API startup check: ${result.reason}`);
    }
  }
}
