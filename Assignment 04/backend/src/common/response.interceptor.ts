import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable, catchError, map, throwError } from 'rxjs';
import { traceStage } from './trace';
@Injectable()
export class ResponseInterceptor implements NestInterceptor {
  intercept(context:ExecutionContext,next:CallHandler):Observable<unknown> {
    const requestId=context.switchToHttp().getRequest().requestId;
    traceStage('interceptor:enter');
    return next.handle().pipe(map(data => {
      traceStage('interceptor:return');
      return {success:true,data,requestId};
    }),catchError(error => {traceStage('interceptor:error');return throwError(() => error);}));
  }
}
