import { ConflictException, Inject, Injectable } from '@nestjs/common';
import { hash } from 'bcryptjs';
import { Actor, Role, User } from '../storage/models';
import { FIXFLOW_STORE, FixFlowStore, nextId } from '../storage/store';
export function publicUser(user: User): Actor {
  const {passwordHash: _secret, ...safe} = user;
  return safe;
}
@Injectable()
export class UsersService {
  constructor(@Inject(FIXFLOW_STORE) private readonly store: FixFlowStore) {}
  findById(id: number): User | undefined { return this.store.read(s => s.users.find(u => u.id === id)); }
  findByEmail(email: string): User | undefined { return this.store.read(s => s.users.find(u => u.email === email.trim().toLowerCase())); }
  async register(input: {fullName:string;email:string;password:string}): Promise<Actor> {
    const email = input.email.trim().toLowerCase();
    const passwordHash = await hash(input.password,12);
    // Hashing is async, but duplicate check AND insertion happen in one synchronous transaction.
    return this.store.transaction(s => {
      if (s.users.some(u => u.email === email)) throw new ConflictException('Email is already registered');
      const user: User = {id:nextId(s,'user'),fullName:input.fullName.trim(),email,passwordHash,role:Role.REQUESTER,supportedCategoryIds:[]};
      s.users.push(user);
      return publicUser(user);
    });
  }
}
