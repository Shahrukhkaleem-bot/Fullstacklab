import 'reflect-metadata';
import { BadRequestException, INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { json, NextFunction, Request, Response, static as serveStatic } from 'express';
import { existsSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { AppModule } from './app.module';
import { HttpMiddleware } from './common/http.middleware';

/** Serves `frontend/dist` when it has been built; unknown page URLs fall back to React Router. */
function serveFrontend(app:INestApplication):void {
  const folder=resolve(__dirname,'../../frontend/dist');
  const index=join(folder,'index.html');
  if(!existsSync(index)) return;
  app.use(serveStatic(folder));
  app.use((request:Request,response:Response,next:NextFunction) => {
    const isPage=request.method === 'GET' && !/^\/api(\/|$)/i.test(request.path) && !extname(request.path);
    if(isPage) response.sendFile(index); else next();
  });
}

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
  serveFrontend(app);
  app.setGlobalPrefix('api');
  app.enableShutdownHooks();
  await app.init();
  return app;
}
