import { Injectable, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { NextFunction, Request, Response } from 'express';
import { requestContext, traceStage } from './trace';
export type TracedRequest = Request & {requestId:string};
@Injectable()
export class HttpMiddleware implements NestMiddleware {
  use(request:TracedRequest,response:Response,next:NextFunction):void {
    const requestId=randomUUID();
    request.requestId=requestId;
    response.setHeader('X-Request-Id',requestId);
    const started=performance.now();
    response.once('finish',() => console.log(JSON.stringify({event:'http',requestId,method:request.method,path:request.path,statusCode:response.statusCode,durationMs:Math.round((performance.now()-started)*100)/100})));
    requestContext.run({requestId,traced:process.env.TRACE_LIFECYCLE==='true' && request.method==='POST' && request.path==='/api/requests'},() => {traceStage('middleware');next();});
  }
}
