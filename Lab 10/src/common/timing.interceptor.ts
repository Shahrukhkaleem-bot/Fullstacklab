import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { flow } from './flow-log';

/** Stages 3 and 6 - wraps the controller: starts a timer before, sets X-Response-Time after. */
@Injectable()
export class TimingInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const started = Date.now();
    flow('3 Interceptor', 'before the controller (timer started)');
    const res = context.switchToHttp().getResponse();
    return next.handle().pipe(
      tap(() => {
        const ms = Date.now() - started;
        if (!res.headersSent) res.setHeader('X-Response-Time', `${ms}ms`);
        flow('6 Interceptor', `after the controller (${ms}ms)`);
      })
    );
  }
}
