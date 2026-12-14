import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import { databaseConfig } from './database.config';
@Injectable()
export class DatabaseService implements OnModuleDestroy {
  readonly pool?: Pool;
  constructor() {
    if (process.env.FIXFLOW_STORAGE === 'memory') return;
    this.pool = new Pool(databaseConfig());
    this.pool.on('error',() => console.error('An idle database connection failed; check database availability.'));
  }
  connect() {
    if (!this.pool) throw new Error('PostgreSQL storage is not enabled');
    return this.pool.connect();
  }
  async onModuleDestroy(): Promise<void> { await this.pool?.end(); }
}
