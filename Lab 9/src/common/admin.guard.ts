import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { flow } from './flow-log';

/** Stage 2 - only requests with the header `x-role: admin` may change products. */
@Injectable()
export class AdminGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    const role = req.headers['x-role'];
    if (role !== 'admin') {
      flow('2 Guard', `AdminGuard blocked ${req.method} ${req.originalUrl}`);
      throw new ForbiddenException('Admin only: send the header "x-role: admin"');
    }
    flow('2 Guard', 'AdminGuard allowed the request');
    return true;
  }
}
