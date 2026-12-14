import { AsyncLocalStorage } from 'node:async_hooks';
export const requestContext = new AsyncLocalStorage<{requestId: string; traced: boolean}>();
export function traceStage(stage: string): void {
  const context = requestContext.getStore();
  if (context?.traced) console.log(JSON.stringify({event:'lifecycle',requestId:context.requestId,stage}));
}
