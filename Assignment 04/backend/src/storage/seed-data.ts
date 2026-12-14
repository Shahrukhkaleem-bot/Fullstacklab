import { INestApplicationContext } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { hash } from 'bcryptjs';
import { Assignment, Priority, RequestStatus as Status, Role, ServiceRequest, User } from './models';
import { emptyState, FIXFLOW_STORE, FixFlowStore, nextId } from './store';

export async function seedDemo(app:INestApplicationContext,options:{reset?:boolean}={}):Promise<{seeded:boolean}> {
  if(options.reset && process.env.FIXFLOW_STORAGE!=='memory' && process.env.FIXFLOW_ALLOW_TEST_RESET!=='true') {
    throw new Error('Database reset is allowed only with FIXFLOW_ALLOW_TEST_RESET=true on a disposable test database');
  }
  const password=process.env.DEMO_PASSWORD;
  if(!password || password.startsWith('replace-with-') || password.length < 8 || password.length > 72 || Buffer.byteLength(password)>72 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    throw new Error('Set DEMO_PASSWORD to a local demonstration password (8-72 characters, at most 72 UTF-8 bytes, letter and digit)');
  }
  const passwordHash=await hash(password,12);
  const store=app.get<FixFlowStore>(FIXFLOW_STORE);
  return store.transaction(state => {
    if(!options.reset && (state.users.length || state.categories.length || state.requests.length || Object.values(state.counters).some(value=>value!==0))) return {seeded:false};
    Object.assign(state,emptyState());
    const accounts:Array<[string,Role,number[]]>=[['requester1',Role.REQUESTER,[]],['requester2',Role.REQUESTER,[]],['technician1',Role.TECHNICIAN,[1,3]],['technician2',Role.TECHNICIAN,[2,4]],['technician3',Role.TECHNICIAN,[1,2,3,4]],['dispatcher',Role.DISPATCHER,[]]];
    for(const [name,role,supportedCategoryIds] of accounts) {
      const user:User={id:nextId(state,'user'),authId:randomUUID(),fullName:`Demo ${name}`,email:`${name}@fixflow.test`,role,supportedCategoryIds,passwordHash};
      state.users.push(user);
    }
    const names=['Electrical','Plumbing','IT Support','Furniture'];
    names.forEach(name => state.categories.push({id:nextId(state,'category'),name,description:`Campus ${name.toLowerCase()} maintenance and repair services.`,active:true}));
    const definitions:Array<[string,number,number,Status,number|null]>=[
      ['Flickering lecture hall lights',1,1,Status.OPEN,null],
      ['Projector network connection failure',1,3,Status.ASSIGNED,3],
      ['Leaking laboratory washbasin',2,2,Status.IN_PROGRESS,4],
      ['Broken seminar room chair',2,4,Status.RESOLVED,5],
      ['Repaired office power outlet',1,1,Status.CLOSED,5],
      ['Duplicate library network request',2,3,Status.CANCELLED,null]
    ];
    definitions.forEach(([title,requesterId,categoryId,status,technicianId],index) => {
      const createdAt=new Date(Date.UTC(2026,10,1,9,index)).toISOString();
      const assignment:Assignment|null=technicianId ? {technicianId,assignedBy:6,assignedAt:createdAt} : null;
      const request:ServiceRequest={id:nextId(state,'request'),title,description:`Please inspect and repair the reported issue: ${title.toLowerCase()}.`,categoryId,building:'Main Block',room:`10${index+1}`,priority:Priority.MEDIUM,requesterId,status:Status.OPEN,createdAt,updatedAt:createdAt,assignment,completedByTechnicianId:null,history:[],feedback:null};
      const event=(newStatus:Status,actorId:number,note:string|null=null) => {
        const oldStatus=request.history.length ? request.status : null;
        const timestamp=new Date(Date.parse(createdAt)+request.history.length*1000).toISOString();
        request.history.push({id:nextId(state,'history'),oldStatus,newStatus,actorId,timestamp,note});request.status=newStatus;request.updatedAt=timestamp;
      };
      event(Status.OPEN,requesterId);
      if(status===Status.CANCELLED) event(Status.CANCELLED,requesterId);
      if(technicianId) {
        event(Status.ASSIGNED,6);
        if(status!==Status.ASSIGNED) event(Status.IN_PROGRESS,technicianId);
        if(status===Status.RESOLVED || status===Status.CLOSED) {
          event(Status.RESOLVED,technicianId,'Inspected the equipment, replaced the faulty part, and verified operation.');
          request.completedByTechnicianId=technicianId;
        }
        if(status===Status.CLOSED) {
          event(Status.CLOSED,requesterId);
          request.feedback={id:nextId(state,'feedback'),requestId:request.id,requesterId,technicianId,rating:5,comment:'The repair is working well.',createdAt:request.updatedAt};
        }
      }
      state.requests.push(request);
    });
    return {seeded:true};
  });
}
