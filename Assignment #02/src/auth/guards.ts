import { CanActivate, ExecutionContext, ForbiddenException, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { PUBLIC_KEY, ROLES_KEY } from './decorators';
import { UsersService, publicUser } from '../users/users.service';
import { Role } from '../storage/models';
import { traceStage } from '../common/trace';
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(private readonly reflector:Reflector,private readonly jwt:JwtService,private readonly users:UsersService) {}
  async canActivate(context:ExecutionContext):Promise<boolean> {
    traceStage('auth-guard');
    if(this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY,[context.getHandler(),context.getClass()])) return true;
    const request=context.switchToHttp().getRequest();
    const header=request.headers.authorization;
    if(typeof header !== 'string' || !/^Bearer \S+$/i.test(header)) throw new UnauthorizedException('A Bearer access token is required');
    try {
      const payload=await this.jwt.verifyAsync(header.split(' ')[1],{algorithms:['HS256']});
      if(!Number.isSafeInteger(payload.sub) || payload.sub < 1 || !Number.isFinite(payload.exp)) throw new Error('Invalid claims');
      const user=this.users.findById(payload.sub);
      if(!user) throw new Error('Unknown user');
      request.user=publicUser(user);
      return true;
    } catch { throw new UnauthorizedException('Invalid or expired access token'); }
  }
}
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector:Reflector) {}
  canActivate(context:ExecutionContext):boolean {
    traceStage('roles-guard');
    const roles=this.reflector.getAllAndOverride<Role[]>(ROLES_KEY,[context.getHandler(),context.getClass()]);
    if(!roles) return true;
    if(!roles.includes(context.switchToHttp().getRequest().user?.role)) throw new ForbiddenException('Your role cannot perform this operation');
    return true;
  }
}
