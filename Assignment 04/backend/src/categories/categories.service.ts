import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { Actor, Category, Role } from '../storage/models';
import { FIXFLOW_STORE, FixFlowStore, nextId } from '../storage/store';
import { CreateCategoryDto, UpdateCategoryDto } from './categories.dto';

@Injectable()
export class CategoriesService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async list(): Promise<Category[]> {
    return this.store.read(state => state.categories.filter(category => category.active).sort((a, b) => a.id - b.id));
  }

  async listAll(): Promise<Category[]> {
    return this.store.read(state => [...state.categories].sort((a, b) => a.id - b.id));
  }

  async create(actor: Actor, input: CreateCategoryDto): Promise<Category> {
    this.requireDispatcher(actor);
    return this.store.transaction(state => {
      if (state.categories.some(category => category.name.toLowerCase() === input.name.toLowerCase())) {
        throw new ConflictException('A category with this name already exists');
      }
      const category: Category = { id: nextId(state, 'category'), name: input.name, description: input.description, active: input.active ?? true };
      state.categories.push(category);
      return category;
    });
  }

  async update(actor: Actor, id: number, input: UpdateCategoryDto): Promise<Category> {
    this.requireDispatcher(actor);
    if (!Object.values(input).some(value => value !== undefined)) throw new BadRequestException('Provide at least one category field to update');
    return this.store.transaction(state => {
      const category = state.categories.find(item => item.id === id);
      if (!category) throw new NotFoundException('Category not found');
      if (input.name !== undefined && state.categories.some(item => item.id !== id && item.name.toLowerCase() === input.name!.toLowerCase())) {
        throw new ConflictException('A category with this name already exists');
      }
      if (input.name !== undefined) category.name = input.name;
      if (input.description !== undefined) category.description = input.description;
      if (input.active !== undefined) category.active = input.active;
      return category;
    });
  }

  private requireDispatcher(actor: Actor): void {
    if (actor.role !== Role.DISPATCHER) throw new ForbiddenException('Only dispatchers may manage categories');
  }
}
