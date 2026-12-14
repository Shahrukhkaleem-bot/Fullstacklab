export enum Role { REQUESTER = 'REQUESTER', TECHNICIAN = 'TECHNICIAN', DISPATCHER = 'DISPATCHER' }
export enum Priority { LOW = 'LOW', MEDIUM = 'MEDIUM', HIGH = 'HIGH' }
export enum RequestStatus { OPEN = 'OPEN', ASSIGNED = 'ASSIGNED', IN_PROGRESS = 'IN_PROGRESS', RESOLVED = 'RESOLVED', CLOSED = 'CLOSED', CANCELLED = 'CANCELLED' }
export interface User { id: number; authId: string; fullName: string; email: string; passwordHash: string; role: Role; supportedCategoryIds: number[]; }
export type Actor = Omit<User, 'passwordHash' | 'authId'>;
export interface Category { id: number; name: string; description: string; active: boolean; }
export interface HistoryEvent { id: number; oldStatus: RequestStatus | null; newStatus: RequestStatus; actorId: number; timestamp: string; note: string | null; }
export interface Assignment { technicianId: number; assignedBy: number; assignedAt: string; }
export interface Feedback { id: number; requestId: number; requesterId: number; technicianId: number; rating: number; comment: string | null; createdAt: string; }
export interface ServiceRequest {
  id: number; title: string; description: string; categoryId: number; building: string; room: string;
  priority: Priority; requesterId: number; status: RequestStatus; createdAt: string; updatedAt: string;
  assignment: Assignment | null; completedByTechnicianId: number | null; history: HistoryEvent[]; feedback: Feedback | null;
}
export interface StoreState { users: User[]; categories: Category[]; requests: ServiceRequest[]; counters: Record<'user' | 'category' | 'request' | 'history' | 'feedback', number>; }
