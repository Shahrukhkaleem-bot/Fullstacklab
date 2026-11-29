import { Module } from '@nestjs/common';
import { FIXFLOW_STORE } from './store';
import { MemoryStore } from './memory.store';
@Module({ providers: [{provide: FIXFLOW_STORE, useClass: MemoryStore}], exports: [FIXFLOW_STORE] })
export class StorageModule {}
