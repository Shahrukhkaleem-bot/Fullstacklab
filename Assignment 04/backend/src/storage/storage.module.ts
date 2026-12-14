import { Module } from '@nestjs/common';
import { FIXFLOW_STORE } from './store';
import { MemoryStore } from './memory.store';
import { PostgresStore } from './postgres.store';
import { DatabaseService } from './database.service';
@Module({ providers: [DatabaseService,MemoryStore,PostgresStore,{
  provide:FIXFLOW_STORE,inject:[MemoryStore,PostgresStore],useFactory:(memory:MemoryStore,postgres:PostgresStore)=>{
    const storage=process.env.FIXFLOW_STORAGE ?? 'postgres';
    if(!['memory','postgres'].includes(storage)) throw new Error('FIXFLOW_STORAGE must be postgres or memory');
    return storage==='memory'?memory:postgres;
  }
}], exports: [FIXFLOW_STORE] })
export class StorageModule {}
