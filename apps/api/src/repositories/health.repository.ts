import { checkDatabaseHealth } from '../config/database.js';

export class HealthRepository {
  async pingDatabase() {
    return checkDatabaseHealth();
  }
}

export const healthRepository = new HealthRepository();
