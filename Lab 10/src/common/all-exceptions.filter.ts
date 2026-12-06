import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { flow } from './flow-log';

/** Stage 7 - every error leaves the API in the same JSON shape. */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest();
    const res = ctx.getResponse();

    const status = exception instanceof HttpException ? exception.getStatus() : HttpStatus.INTERNAL_SERVER_ERROR;
    let message: string | string[] = 'Internal server error';
    if (exception instanceof HttpException) {
      const body = exception.getResponse() as any;
      message = typeof body === 'string' ? body : body.message ?? exception.message;
    }

    flow('7 Exception filter', `${status} ${Array.isArray(message) ? message.join('; ') : message}`);
    res.status(status).json({ statusCode: status, message, path: req.originalUrl, timestamp: new Date().toISOString() });
  }
}
