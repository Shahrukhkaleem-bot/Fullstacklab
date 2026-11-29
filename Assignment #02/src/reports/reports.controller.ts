import { Controller, Get } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators';
import { Actor, Role } from '../storage/models';
import { ReportsService } from './reports.service';

@Controller('dashboard')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  @Roles(Role.REQUESTER, Role.TECHNICIAN, Role.DISPATCHER)
  dashboard(@CurrentUser() actor: Actor) { return this.reports.dashboard(actor); }
}
