import { PoolClient } from 'pg';
import { StoreState } from './models';
import { emptyState } from './store';

type Row = Record<string, unknown>;
type Table = {name:string; keys:string[]; columns:string[]; rows:Row[]};
const iso = (value:Date|string):string => new Date(value).toISOString();

export async function loadState(client:PoolClient):Promise<StoreState> {
  const state=emptyState();
  const users=await client.query('SELECT * FROM fixflow.users ORDER BY id');
  state.users=users.rows.map(u=>({id:u.id,authId:u.auth_id,fullName:u.full_name,email:u.email,passwordHash:u.password_hash,role:u.role,supportedCategoryIds:[]}));
  const categories=await client.query('SELECT * FROM fixflow.categories ORDER BY id');
  state.categories=categories.rows;
  const byUser=new Map(state.users.map(u=>[u.id,u]));
  const skills=await client.query('SELECT * FROM fixflow.technician_categories ORDER BY technician_id,category_id');
  for(const skill of skills.rows) byUser.get(skill.technician_id)!.supportedCategoryIds.push(skill.category_id);
  const requests=await client.query('SELECT * FROM fixflow.requests ORDER BY id');
  state.requests=requests.rows.map(r=>({id:r.id,title:r.title,description:r.description,categoryId:r.category_id,building:r.building,room:r.room,priority:r.priority,requesterId:r.requester_id,status:r.status,createdAt:iso(r.created_at),updatedAt:iso(r.updated_at),completedByTechnicianId:r.completed_by_technician_id,assignment:null,feedback:null,history:[]}));
  const byRequest=new Map(state.requests.map(r=>[r.id,r]));
  const assignments=await client.query('SELECT * FROM fixflow.assignments ORDER BY request_id');
  for(const a of assignments.rows) byRequest.get(a.request_id)!.assignment={technicianId:a.technician_id,assignedBy:a.assigned_by,assignedAt:iso(a.assigned_at)};
  const history=await client.query('SELECT * FROM fixflow.status_history ORDER BY id');
  for(const h of history.rows) byRequest.get(h.request_id)!.history.push({id:h.id,oldStatus:h.old_status,newStatus:h.new_status,actorId:h.actor_id,timestamp:iso(h.occurred_at),note:h.note});
  const feedback=await client.query('SELECT * FROM fixflow.feedback ORDER BY id');
  for(const f of feedback.rows) byRequest.get(f.request_id)!.feedback={id:f.id,requestId:f.request_id,requesterId:f.requester_id,technicianId:f.technician_id,rating:f.rating,comment:f.comment,createdAt:iso(f.created_at)};
  const counters=await client.query('SELECT * FROM fixflow.counters ORDER BY entity');
  if(counters.rows.length!==5) throw new Error('Missing FixFlow counter metadata; run db:migrate');
  for(const counter of counters.rows) state.counters[counter.entity as keyof StoreState['counters']]=counter.value;
  return state;
}

function tables(state:StoreState):Table[] {
  return [
    {name:'categories',keys:['id'],columns:['id','name','description','active'],rows:state.categories.map(c=>({...c}))},
    {name:'users',keys:['id'],columns:['id','auth_id','full_name','email','password_hash','role'],rows:state.users.map(u=>({id:u.id,auth_id:u.authId,full_name:u.fullName,email:u.email,password_hash:u.passwordHash,role:u.role}))},
    {name:'technician_categories',keys:['technician_id','category_id'],columns:['technician_id','category_id'],rows:state.users.flatMap(u=>u.supportedCategoryIds.map(categoryId=>({technician_id:u.id,category_id:categoryId})))},
    {name:'requests',keys:['id'],columns:['id','title','description','category_id','building','room','priority','requester_id','status','created_at','updated_at','completed_by_technician_id'],rows:state.requests.map(r=>({id:r.id,title:r.title,description:r.description,category_id:r.categoryId,building:r.building,room:r.room,priority:r.priority,requester_id:r.requesterId,status:r.status,created_at:r.createdAt,updated_at:r.updatedAt,completed_by_technician_id:r.completedByTechnicianId}))},
    {name:'assignments',keys:['request_id'],columns:['request_id','technician_id','assigned_by','assigned_at'],rows:state.requests.flatMap(r=>r.assignment?[{request_id:r.id,technician_id:r.assignment.technicianId,assigned_by:r.assignment.assignedBy,assigned_at:r.assignment.assignedAt}]:[])},
    {name:'status_history',keys:['id'],columns:['id','request_id','old_status','new_status','actor_id','occurred_at','note'],rows:state.requests.flatMap(r=>r.history.map(h=>({id:h.id,request_id:r.id,old_status:h.oldStatus,new_status:h.newStatus,actor_id:h.actorId,occurred_at:h.timestamp,note:h.note})))},
    {name:'feedback',keys:['id'],columns:['id','request_id','requester_id','technician_id','rating','comment','created_at'],rows:state.requests.flatMap(r=>r.feedback?[{id:r.feedback.id,request_id:r.id,requester_id:r.feedback.requesterId,technician_id:r.feedback.technicianId,rating:r.feedback.rating,comment:r.feedback.comment,created_at:r.feedback.createdAt}]:[])},
    {name:'counters',keys:['entity'],columns:['entity','value'],rows:Object.entries(state.counters).map(([entity,value])=>({entity,value}))}
  ];
}

export async function persistChanges(client:PoolClient,before:StoreState,after:StoreState):Promise<void> {
  const previous=tables(before), next=tables(after);
  const key=(table:Table,row:Row)=>JSON.stringify(table.keys.map(k=>row[k]));
  // Delete children before parents; deferred foreign keys also support the opt-in disposable test reset.
  for(let index=previous.length-1;index>=0;index--) {
    const table=previous[index], keys=new Set(next[index].rows.map(r=>key(table,r)));
    for(const row of table.rows) if(!keys.has(key(table,row))) {
      await client.query(`DELETE FROM fixflow.${table.name} WHERE ${table.keys.map((k,i)=>`${k}=$${i+1}`).join(' AND ')}`,table.keys.map(k=>row[k]));
    }
  }
  for(let index=0;index<next.length;index++) {
    const table=next[index], old=new Map(previous[index].rows.map(r=>[key(table,r),r]));
    for(const row of table.rows) {
      if(JSON.stringify(old.get(key(table,row)))===JSON.stringify(row)) continue;
      const mutable=table.columns.filter(c=>!table.keys.includes(c));
      const conflict=mutable.length?`DO UPDATE SET ${mutable.map(c=>`${c}=EXCLUDED.${c}`).join(',')}`:'DO NOTHING';
      // Table/column identifiers are fixed literals above. Every data value is a bound parameter.
      await client.query(`INSERT INTO fixflow.${table.name} (${table.columns.join(',')}) VALUES (${table.columns.map((_,i)=>`$${i+1}`).join(',')}) ON CONFLICT (${table.keys.join(',')}) ${conflict}`,table.columns.map(c=>row[c]));
    }
  }
}
