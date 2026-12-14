import { Controller, Get } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators';
import { Actor, Role } from '../storage/models';
import { UsersService } from './users.service';

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  /** Lets the React app confirm a stored token and restore the signed-in user. */
  @Get('me')
  @Roles(Role.REQUESTER, Role.TECHNICIAN, Role.DISPATCHER)
  me(@CurrentUser() actor: Actor) { return actor; }

  @Get('technicians')
  @Roles(Role.DISPATCHER)
  technicians() { return this.users.technicians(); }
}
