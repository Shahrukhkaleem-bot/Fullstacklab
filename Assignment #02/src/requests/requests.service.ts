import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { traceStage } from '../common/trace';
import { Actor, Feedback, RequestStatus, Role, ServiceRequest, StoreState } from '../storage/models';
import { FIXFLOW_STORE, FixFlowStore, nextId } from '../storage/store';
import { AssignRequestDto, CreateRequestDto, FeedbackDto, ListRequestsDto, ReopenRequestDto, ResolveRequestDto, UpdateRequestDto } from './requests.dto';

export function isActive(request: ServiceRequest): boolean {
  return request.status !== RequestStatus.CLOSED && request.status !== RequestStatus.CANCELLED;
}

export function isCurrentJob(request: ServiceRequest): boolean {
  return request.status === RequestStatus.ASSIGNED || request.status === RequestStatus.IN_PROGRESS;
}

/** Scope records before filtering, sorting, totals, or reporting. */
export function canViewRequest(actor: Actor, request: ServiceRequest): boolean {
  return actor.role === Role.DISPATCHER
    || (actor.role === Role.REQUESTER && request.requesterId === actor.id)
    || (actor.role === Role.TECHNICIAN && request.assignment?.technicianId === actor.id);
}

@Injectable()
export class RequestsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  create(actor: Actor, input: CreateRequestDto): ServiceRequest {
    traceStage('service');
    this.requireRole(actor, Role.REQUESTER);
    return this.store.transaction(state => {
      this.requireActiveCategory(state, input.categoryId);
      this.checkRequesterCapacity(state, actor.id);
      const timestamp = new Date().toISOString();
      const request: ServiceRequest = {
        id: nextId(state, 'request'), title: input.title, description: input.description,
        categoryId: input.categoryId, building: input.building, room: input.room, priority: input.priority,
        requesterId: actor.id, status: RequestStatus.OPEN, createdAt: timestamp, updatedAt: timestamp,
        assignment: null, completedByTechnicianId: null, feedback: null,
        history: [{ id: nextId(state, 'history'), oldStatus: null, newStatus: RequestStatus.OPEN, actorId: actor.id, timestamp, note: null }],
      };
      state.requests.push(request);
      return request;
    });
  }

  list(actor: Actor, query: ListRequestsDto) {
    return this.store.read(state => {
      const search = query.search?.toLowerCase();
      const matches = state.requests.filter(request => canViewRequest(actor, request))
        .filter(request => search === undefined || request.title.toLowerCase().includes(search))
        .filter(request => query.categoryId === undefined || request.categoryId === query.categoryId)
        .filter(request => query.status === undefined || request.status === query.status)
        .filter(request => query.priority === undefined || request.priority === query.priority)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id);
      const page = query.page ?? 1;
      const limit = query.limit ?? 10;
      return { items: matches.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: matches.length, totalPages: Math.ceil(matches.length / limit) } };
    });
  }

  details(actor: Actor, id: number): ServiceRequest {
    return this.store.read(state => this.getPermittedRequest(state, actor, id));
  }

  update(actor: Actor, id: number, input: UpdateRequestDto): ServiceRequest {
    this.requireRole(actor, Role.REQUESTER);
    return this.store.transaction(state => {
      const request = this.getPermittedRequest(state, actor, id);
      if (!Object.values(input).some(value => value !== undefined)) throw new BadRequestException('Provide at least one request field to update');
      this.requireStatus(request, RequestStatus.OPEN);
      if (input.categoryId !== undefined) this.requireActiveCategory(state, input.categoryId);
      // Explicit field copies keep identity, assignment, status and history server-owned.
      if (input.title !== undefined) request.title = input.title;
      if (input.description !== undefined) request.description = input.description;
      if (input.categoryId !== undefined) request.categoryId = input.categoryId;
      if (input.building !== undefined) request.building = input.building;
      if (input.room !== undefined) request.room = input.room;
      if (input.priority !== undefined) request.priority = input.priority;
      request.updatedAt = new Date().toISOString();
      return request;
    });
  }

  cancel(actor: Actor, id: number): ServiceRequest {
    this.requireRole(actor, Role.REQUESTER);
    return this.store.transaction(state => {
      const request = this.getPermittedRequest(state, actor, id);
      this.requireStatus(request, RequestStatus.OPEN);
      this.changeStatus(state, request, RequestStatus.CANCELLED, actor);
      return request;
    });
  }

  assign(actor: Actor, id: number, input: AssignRequestDto): ServiceRequest {
    this.requireRole(actor, Role.DISPATCHER);
    return this.store.transaction(state => {
      const request = this.getPermittedRequest(state, actor, id);
      this.requireStatus(request, RequestStatus.OPEN);
      const technician = state.users.find(user => user.id === input.technicianId);
      if (!technician) throw new NotFoundException('Technician not found');
      if (technician.role !== Role.TECHNICIAN) throw new BadRequestException('The selected user is not a technician');
      if (!technician.supportedCategoryIds.includes(request.categoryId)) throw new BadRequestException('The technician does not support this request category');
      const workload = state.requests.filter(item => item.assignment?.technicianId === technician.id && isCurrentJob(item)).length;
      if (workload >= 3) throw new ConflictException('The technician already has three active jobs');
      const timestamp = new Date().toISOString();
      request.assignment = { technicianId: technician.id, assignedBy: actor.id, assignedAt: timestamp };
      this.changeStatus(state, request, RequestStatus.ASSIGNED, actor, null, timestamp);
      return request;
    });
  }

  start(actor: Actor, id: number): ServiceRequest {
    this.requireRole(actor, Role.TECHNICIAN);
    return this.store.transaction(state => {
      const request = this.getPermittedRequest(state, actor, id);
      this.requireStatus(request, RequestStatus.ASSIGNED);
      this.changeStatus(state, request, RequestStatus.IN_PROGRESS, actor);
      return request;
    });
  }

  resolve(actor: Actor, id: number, input: ResolveRequestDto): ServiceRequest {
    this.requireRole(actor, Role.TECHNICIAN);
    return this.store.transaction(state => {
      const request = this.getPermittedRequest(state, actor, id);
      this.requireStatus(request, RequestStatus.IN_PROGRESS);
      request.completedByTechnicianId = actor.id;
      this.changeStatus(state, request, RequestStatus.RESOLVED, actor, input.resolutionNote);
      return request;
    });
  }

  close(actor: Actor, id: number): ServiceRequest {
    this.requireRole(actor, Role.REQUESTER);
    return this.store.transaction(state => {
      const request = this.getPermittedRequest(state, actor, id);
      this.requireStatus(request, RequestStatus.RESOLVED);
      this.changeStatus(state, request, RequestStatus.CLOSED, actor);
      return request;
    });
  }

  reopen(actor: Actor, id: number, input: ReopenRequestDto): ServiceRequest {
    this.requireRole(actor, Role.REQUESTER);
    return this.store.transaction(state => {
      const request = this.getPermittedRequest(state, actor, id);
      this.requireStatus(request, RequestStatus.RESOLVED);
      // The assignment explicitly counts RESOLVED, including this request, toward five.
      this.checkRequesterCapacity(state, actor.id);
      request.assignment = null;
      request.completedByTechnicianId = null;
      this.changeStatus(state, request, RequestStatus.OPEN, actor, input.reason);
      return request;
    });
  }

  feedback(actor: Actor, id: number, input: FeedbackDto): Feedback {
    this.requireRole(actor, Role.REQUESTER);
    return this.store.transaction(state => {
      const request = this.getPermittedRequest(state, actor, id);
      this.requireStatus(request, RequestStatus.CLOSED);
      if (request.feedback !== null) throw new ConflictException('Feedback has already been submitted for this request');
      if (request.completedByTechnicianId === null) throw new ConflictException('The request has no completed repair to rate');
      const feedback: Feedback = {
        id: nextId(state, 'feedback'), requestId: id, requesterId: actor.id,
        technicianId: request.completedByTechnicianId, rating: input.rating,
        comment: input.comment ?? null, createdAt: new Date().toISOString(),
      };
      request.feedback = feedback;
      return feedback;
    });
  }

  private getPermittedRequest(state: StoreState, actor: Actor, id: number): ServiceRequest {
    const request = state.requests.find(item => item.id === id);
    if (!request) throw new NotFoundException('Request not found');
    if (!canViewRequest(actor, request)) throw new ForbiddenException('You do not have access to this request');
    return request;
  }

  private requireRole(actor: Actor, role: Role): void {
    if (actor.role !== role) throw new ForbiddenException('Your role cannot perform this operation');
  }

  private requireStatus(request: ServiceRequest, status: RequestStatus): void {
    if (request.status !== status) throw new ConflictException(`This operation requires a request with status ${status}`);
  }

  private requireActiveCategory(state: StoreState, id: number): void {
    const category = state.categories.find(item => item.id === id);
    if (!category) throw new NotFoundException('Category not found');
    if (!category.active) throw new BadRequestException('The selected category is inactive');
  }

  private checkRequesterCapacity(state: StoreState, requesterId: number): void {
    if (state.requests.filter(request => request.requesterId === requesterId && isActive(request)).length >= 5) {
      throw new ConflictException('A requester may have at most five active requests');
    }
  }

  private changeStatus(state: StoreState, request: ServiceRequest, newStatus: RequestStatus, actor: Actor, note: string | null = null, timestamp = new Date().toISOString()): void {
    request.history.push({ id: nextId(state, 'history'), oldStatus: request.status, newStatus, actorId: actor.id, timestamp, note });
    request.status = newStatus;
    request.updatedAt = timestamp;
  }
}
