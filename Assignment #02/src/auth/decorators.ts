import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { Role } from '../storage/models';
export const PUBLIC_KEY = 'fixflow.public';
export const ROLES_KEY = 'fixflow.roles';
export const Public = () => SetMetadata(PUBLIC_KEY,true);
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY,roles);
export const CurrentUser = createParamDecorator((_data:unknown, context:ExecutionContext) => context.switchToHttp().getRequest().user);
