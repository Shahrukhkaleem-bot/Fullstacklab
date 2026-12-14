import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { randomUUID } from 'node:crypto';
import { isCurrentJob } from '../requests/requests.service';
import { Actor, Role, User } from '../storage/models';
import { FIXFLOW_STORE, FixFlowStore, nextId } from '../storage/store';
export interface TechnicianSummary { id: number; fullName: string; supportedCategoryIds: number[]; workload: number; }
export function publicUser(user: User): Actor {
  const {passwordHash: _secret, authId: _authId, ...safe} = user;
  return safe;
}
@Injectable()
export class UsersService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}
  async findById(id: number): Promise<User | undefined> { return this.store.read(s => s.users.find(u => u.id === id)); }
  async findByEmail(email: string): Promise<User | undefined> { return this.store.read(s => s.users.find(u => u.email === email.trim().toLowerCase())); }
  async technicians(): Promise<TechnicianSummary[]> {
    return this.store.read(s => s.users.filter(u => u.role === Role.TECHNICIAN).map(u => ({
      id: u.id, fullName: u.fullName, supportedCategoryIds: u.supportedCategoryIds,
      workload: s.requests.filter(r => r.assignment?.technicianId === u.id && isCurrentJob(r)).length,
    })));
  }
  async register(input: {fullName:string;email:string;password:string}): Promise<Actor> {
    const email = input.email.trim().toLowerCase();
    const passwordHash = await hash(input.password,12);
    // Hash before the transaction; the duplicate check and insertion share its locked snapshot.
    return this.store.transaction(s => {
      if (s.users.some(u => u.email === email)) throw new ConflictException('Email is already registered');
      const user: User = {id:nextId(s,'user'),authId:randomUUID(),fullName:input.fullName.trim(),email,passwordHash,role:Role.REQUESTER,supportedCategoryIds:[]};
      s.users.push(user);
      return publicUser(user);
    });
  }
}
