import { Body, Controller, Get, Param, Patch, Post } from '@nestjs/common';
import { CurrentUser, Roles } from '../auth/decorators';
import { PositiveIdPipe } from '../common/validation';
import { Actor, Role } from '../storage/models';
import { CreateCategoryDto, UpdateCategoryDto } from './categories.dto';
import { CategoriesService } from './categories.service';

@Controller('categories')
export class CategoriesController {
  constructor(private readonly categories: CategoriesService) {}

  @Get()
  @Roles(Role.REQUESTER, Role.TECHNICIAN, Role.DISPATCHER)
  list() { return this.categories.list(); }

  // The catalogue above hides inactive categories; dispatchers need them to reactivate.
  @Get('all')
  @Roles(Role.DISPATCHER)
  listAll() { return this.categories.listAll(); }

  @Post()
  @Roles(Role.DISPATCHER)
  create(@CurrentUser() actor: Actor, @Body() body: CreateCategoryDto) { return this.categories.create(actor, body); }

  @Patch(':id')
  @Roles(Role.DISPATCHER)
  update(@CurrentUser() actor: Actor, @Param('id', PositiveIdPipe) id: number, @Body() body: UpdateCategoryDto) {
    return this.categories.update(actor, id, body);
  }
}
