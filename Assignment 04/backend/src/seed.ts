import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { seedDemo } from './storage/seed-data';
async function seed():Promise<void> {
  const app=await NestFactory.createApplicationContext(AppModule,{logger:false});
  try {
    const result=await seedDemo(app);
    console.log(result.seeded?'Created six demonstration users, four categories and six requests.':'Database already contains data; seed made no changes.');
  } finally {await app.close();}
}
void seed().catch(error=>{console.error(error instanceof Error?error.message:'Seed failed');process.exitCode=1;});
