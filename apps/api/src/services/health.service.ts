import type { HealthStatus } from '@lms/shared';
import { healthRepository } from '../repositories/health.repository.js';

export class HealthService {
  async getHealth(): Promise<HealthStatus> {
    const db = await healthRepository.pingDatabase();
    return {
      status: db.connected ? 'ok' : 'degraded',
      service: 'lms-api',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
      uptimeSeconds: Math.floor(process.uptime()),
      database: db,
    };
  }
}

export const healthService = new HealthService();
