import { Inject, Injectable } from '@nestjs/common';
import { canViewRequest, isCurrentJob } from '../requests/requests.service';
import { Actor, RequestStatus, Role, ServiceRequest } from '../storage/models';
import { FIXFLOW_STORE, FixFlowStore } from '../storage/store';

type StatusCounts = Record<RequestStatus, number>;
export interface Dashboard {
  role: Role;
  countsByStatus: StatusCounts;
  workload?: number;
  countsByCategory?: { categoryId: number; name: string; count: number }[];
  technicians?: { technicianId: number; fullName: string; countsByStatus: StatusCounts; workload: number; feedbackCount: number; averageRating: number | null }[];
}

function countStatuses(requests: ServiceRequest[]): StatusCounts {
  const counts: StatusCounts = { OPEN: 0, ASSIGNED: 0, IN_PROGRESS: 0, RESOLVED: 0, CLOSED: 0, CANCELLED: 0 };
  for (const request of requests) counts[request.status]++;
  return counts;
}

@Injectable()
export class ReportsService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}

  async dashboard(actor: Actor): Promise<Dashboard> {
    return this.store.read(state => {
      const requests = state.requests.filter(request => canViewRequest(actor, request));
      const dashboard: Dashboard = { role: actor.role, countsByStatus: countStatuses(requests) };
      if (actor.role === Role.TECHNICIAN) dashboard.workload = requests.filter(isCurrentJob).length;
      if (actor.role === Role.DISPATCHER) {
        dashboard.countsByCategory = state.categories.map(category => ({ categoryId: category.id, name: category.name, count: requests.filter(request => request.categoryId === category.id).length }));
        dashboard.technicians = state.users.filter(user => user.role === Role.TECHNICIAN).map(technician => {
          const assigned = requests.filter(request => request.assignment?.technicianId === technician.id);
          const feedback = requests.flatMap(request => request.feedback?.technicianId === technician.id ? [request.feedback] : []);
          return {
            technicianId: technician.id, fullName: technician.fullName, countsByStatus: countStatuses(assigned),
            workload: assigned.filter(isCurrentJob).length, feedbackCount: feedback.length,
            averageRating: feedback.length === 0 ? null : Math.round((feedback.reduce((sum, item) => sum + item.rating, 0) / feedback.length) * 100) / 100,
          };
        });
      }
      return dashboard;
    });
  }
}
