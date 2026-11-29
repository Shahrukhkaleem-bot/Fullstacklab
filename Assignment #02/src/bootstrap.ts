import 'reflect-metadata';
import { BadRequestException, INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json, NextFunction, Request, Response } from 'express';
import { AppModule } from './app.module';
import { HttpMiddleware } from './common/http.middleware';

export async function createApp(options:{logger?:false} = {}):Promise<INestApplication> {
  const app=await NestFactory.create(AppModule,{...options,bodyParser:false});
  const middleware=app.get(HttpMiddleware);
  // Register before parsing so even malformed JSON receives a request ID and a final log.
  app.use(middleware.use.bind(middleware));
  app.use(json({limit:'64kb'}));
  // Parser messages can contain raw body fragments, including passwords; never echo them.
  app.use((error: unknown, _request: Request, _response: Response, next: NextFunction) => {
    if (error instanceof SyntaxError) return next(new BadRequestException('Body must contain valid JSON'));
    next(error);
  });
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.init();
  return app;
}
