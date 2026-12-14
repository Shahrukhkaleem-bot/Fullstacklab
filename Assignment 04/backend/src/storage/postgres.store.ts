import { BadRequestException, ConflictException, HttpException, Injectable, OnModuleInit, ServiceUnavailableException } from '@nestjs/common';
import { PoolClient } from 'pg';
import { DatabaseService } from './database.service';
import { StoreState } from './models';
import { FixFlowStore } from './store';
import { loadState, persistChanges } from './postgres.mapping';

// Every application instance and the migration runner use this shared advisory-lock namespace.
export const FIXFLOW_LOCK = 24182803;
@Injectable()
export class PostgresStore implements FixFlowStore, OnModuleInit {
  constructor(private readonly database:DatabaseService) {}
  async onModuleInit():Promise<void> {
    if(process.env.FIXFLOW_STORAGE!=='memory') await this.read(()=>true);
  }
  read<T>(reader:(state:StoreState)=>T):Promise<T> {
    return this.withClient(async client=>{
      await client.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
      await client.query("SET LOCAL statement_timeout = '15s'");
      const result=structuredClone(reader(await loadState(client)));
      await client.query('COMMIT');
      return result;
    });
  }
  transaction<T>(operation:(state:StoreState)=>T):Promise<T> {
    return this.withClient(async client=>{
      // READ COMMITTED obtains fresh statement snapshots AFTER a competing writer releases its lock.
      await client.query('BEGIN ISOLATION LEVEL READ COMMITTED');
      await client.query("SET LOCAL lock_timeout = '15s'");
      await client.query("SET LOCAL statement_timeout = '20s'");
      await client.query('SELECT pg_advisory_xact_lock($1)',[FIXFLOW_LOCK]);
      const before=await loadState(client), draft=structuredClone(before);
      const result=operation(draft);
      if(result && typeof (result as {then?:unknown}).then==='function') throw new Error('Transactions must be synchronous');
      const detached=structuredClone(result);
      await persistChanges(client,before,draft);
      await client.query('COMMIT');
      return detached;
    });
  }
  private async withClient<T>(operation:(client:PoolClient)=>Promise<T>):Promise<T> {
    let client:PoolClient|undefined;
    try {client=await this.database.connect();return await operation(client);}
    catch(error) {
      if(client) await client.query('ROLLBACK').catch(()=>undefined);
      if(error instanceof HttpException) throw error;
      const code=(error as {code?:string})?.code;
      if(code==='23505') throw new ConflictException('A record with that unique value already exists');
      if(code==='23503' || code==='23514' || code==='23502' || code==='22P02') throw new BadRequestException('Database rejected invalid record data');
      if(error instanceof Error && error.message==='Transactions must be synchronous') throw error;
      // PostgreSQL diagnostics may include emails, hashes or bound values. Do not return or log them.
      throw new ServiceUnavailableException('Database operation failed; check the connection and applied migrations');
    } finally {client?.release();}
  }
}
