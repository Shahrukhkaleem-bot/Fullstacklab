import { createApp } from './bootstrap';
import { seedDemo } from './storage/seed-data';
export async function start(seed = process.env.SEED_DEMO === 'true'):Promise<void> {
  const port=Number(process.env.PORT ?? '3000');
  if(!Number.isSafeInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535');
  const app=await createApp();
  try {
    if(seed) await seedDemo(app);
    await app.listen(port,'127.0.0.1');
    console.log(`FixFlow listening at http://127.0.0.1:${port}/api${seed ? ' (seeded demo)' : ''}`);
  } catch(error) {await app.close();throw error;}
}
if(require.main === module) void start().catch(error => {console.error(error instanceof Error ? error.message : 'Startup failed');process.exitCode=1;});
