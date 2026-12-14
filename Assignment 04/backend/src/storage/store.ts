import { StoreState } from './models';
export const FIXFLOW_STORE = 'FIXFLOW_STORE';
export interface FixFlowStore {
  read<T>(reader: (state: StoreState) => T): Promise<T>;
  transaction<T>(operation: (draft: StoreState) => T): Promise<T>;
}
export function emptyState(): StoreState {
  return { users: [], categories: [], requests: [], counters: { user: 0, category: 0, request: 0, history: 0, feedback: 0 } };
}
export function nextId(state: StoreState, entity: keyof StoreState['counters']): number { return ++state.counters[entity]; }
