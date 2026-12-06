import { Injectable, NestMiddleware } from '@nestjs/common';
import { NextFunction, Request, Response } from 'express';
import { flow } from './flow-log';

/** Stage 1 - runs first for every route; logs the request and, once sent, the status code. */
@Injectable()
export class LoggerMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    flow('1 Middleware', `${req.method} ${req.originalUrl}`);
    res.on('finish', () => flow('8 Response', `${req.method} ${req.originalUrl} -> ${res.statusCode}`));
    next();
  }
}
