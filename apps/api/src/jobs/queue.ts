import { logger } from '../utils/logger.js';

export type JobHandler<TPayload = Record<string, unknown>> = (payload: TPayload) => Promise<void>;

/**
 * Local in-memory asynchronous job dispatcher.
 * When REDIS_URL is configured in later phases, this interface can delegate to BullMQ
 * without changing module callers.
 */
class LocalJobQueue {
  private readonly handlers = new Map<string, JobHandler<Record<string, unknown>>>();

  register<TPayload extends Record<string, unknown>>(
    jobName: string,
    handler: JobHandler<TPayload>,
  ): void {
    this.handlers.set(jobName, handler as JobHandler<Record<string, unknown>>);
  }

  enqueue<TPayload extends Record<string, unknown>>(jobName: string, payload: TPayload): void {
    const handler = this.handlers.get(jobName);
    if (!handler) {
      logger.warn('No job handler registered for queued job', { jobName });
      return;
    }

    setImmediate(() => {
      void handler(payload).catch((error: unknown) => {
        logger.error('Background job execution failed', {
          jobName,
          error: error instanceof Error ? error.message : 'Unknown error',
        });
      });
    });
  }
}

export const jobQueue = new LocalJobQueue();
