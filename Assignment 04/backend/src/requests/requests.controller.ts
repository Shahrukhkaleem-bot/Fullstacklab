import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators';
import { traceStage } from '../common/trace';
import { EmptyDto, PositiveIdPipe } from '../common/validation';
import { Actor, Role } from '../storage/models';
import { AssignRequestDto, CreateRequestDto, FeedbackDto, ListRequestsDto, ReopenRequestDto, ResolveRequestDto, UpdateRequestDto } from './requests.dto';
import { RequestsService } from './requests.service';

@Controller('requests')
export class RequestsController {
  constructor(private readonly requests: RequestsService) {}

  @Post()
  @Roles(Role.REQUESTER)
  create(@CurrentUser() actor: Actor, @Body() body: CreateRequestDto) {
    traceStage('controller');
    return this.requests.create(actor, body);
  }

  @Get()
  @Roles(Role.REQUESTER, Role.TECHNICIAN, Role.DISPATCHER)
  list(@CurrentUser() actor: Actor, @Query() query: ListRequestsDto) { return this.requests.list(actor, query); }

  @Get(':id')
  @Roles(Role.REQUESTER, Role.TECHNICIAN, Role.DISPATCHER)
  details(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number) { return this.requests.details(actor, id); }

  @Get(':id/context')
  @Roles(Role.REQUESTER, Role.TECHNICIAN, Role.DISPATCHER)
  context(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number) { return this.requests.context(actor, id); }

  @Patch(':id')
  @Roles(Role.REQUESTER)
  update(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number, @Body() body: UpdateRequestDto) { return this.requests.update(actor, id, body); }

  @Post(':id/cancel') @HttpCode(200)
  @Roles(Role.REQUESTER)
  cancel(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number, @Body() _body: EmptyDto) { return this.requests.cancel(actor, id); }

  @Post(':id/assign') @HttpCode(200)
  @Roles(Role.DISPATCHER)
  assign(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number, @Body() body: AssignRequestDto) { return this.requests.assign(actor, id, body); }

  @Post(':id/start') @HttpCode(200)
  @Roles(Role.TECHNICIAN)
  start(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number, @Body() _body: EmptyDto) { return this.requests.start(actor, id); }

  @Post(':id/resolve') @HttpCode(200)
  @Roles(Role.TECHNICIAN)
  resolve(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number, @Body() body: ResolveRequestDto) { return this.requests.resolve(actor, id, body); }

  @Post(':id/close') @HttpCode(200)
  @Roles(Role.REQUESTER)
  close(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number, @Body() _body: EmptyDto) { return this.requests.close(actor, id); }

  @Post(':id/reopen') @HttpCode(200)
  @Roles(Role.REQUESTER)
  reopen(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number, @Body() body: ReopenRequestDto) { return this.requests.reopen(actor, id, body); }

  @Post(':id/feedback')
  @Roles(Role.REQUESTER)
  feedback(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number, @Body() body: FeedbackDto) { return this.requests.feedback(actor, id, body); }
}
