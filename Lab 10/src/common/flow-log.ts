// Prints one numbered line per request-flow stage so the order can be watched in the terminal.
// Turned off while running tests (FLOW_LOG=off).
export function flow(stage: string, message: string) {
  if (process.env.FLOW_LOG === 'off') return;
  console.log(`[${stage}] ${message}`);
}
