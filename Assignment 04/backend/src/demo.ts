import { randomBytes } from 'node:crypto';
import { createApp } from './bootstrap';
import { seedDemo } from './storage/seed-data';

/** Runs the whole application without a database: data lives in memory until the server stops. */
async function demo():Promise<void> {
  process.env.FIXFLOW_STORAGE='memory';
  process.env.JWT_SECRET ||= randomBytes(32).toString('hex');
  process.env.DEMO_PASSWORD ||= 'Demo12345';
  const port=Number(process.env.PORT ?? '3000');
  const app=await createApp({logger:false});
  await seedDemo(app);
  await app.listen(port,'127.0.0.1');
  console.log(`FixFlow demo (in-memory data): http://127.0.0.1:${port}`);
  console.log(`Sign in as requester1, technician1 or dispatcher @fixflow.test with password ${process.env.DEMO_PASSWORD}`);
}
void demo().catch(error => {console.error(error instanceof Error ? error.message : 'Startup failed');process.exitCode=1;});
