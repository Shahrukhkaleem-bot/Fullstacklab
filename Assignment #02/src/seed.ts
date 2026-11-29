import { start } from './main';
void start(true).catch(error => {console.error(error instanceof Error ? error.message : 'Seed startup failed');process.exitCode=1;});
