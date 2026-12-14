import { Injectable } from '@nestjs/common';
import { emptyState, FixFlowStore } from './store';
import { StoreState } from './models';

@Injectable()
export class MemoryStore implements FixFlowStore {
  private state = emptyState();
  private writing = false;

  async read<T>(reader: (state: StoreState) => T): Promise<T> {
    return reader(structuredClone(this.state));
  }

  async transaction<T>(operation: (draft: StoreState) => T): Promise<T> {
    if (this.writing) throw new Error('Nested transactions are not supported');
    this.writing = true;
    try {
      const draft = structuredClone(this.state);
      const result = operation(draft);
      if (result && typeof (result as {then?: unknown}).then === 'function') {
        throw new Error('Transactions must be synchronous');
      }
      // Clone both before committing, so an uncloneable result cannot partially commit.
      const detachedResult = structuredClone(result);
      const committed = structuredClone(draft);
      this.state = committed;
      return detachedResult;
    } finally { this.writing = false; }
  }
}
