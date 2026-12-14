import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Pool, PoolClient } from 'pg';
import { databaseConfig } from './storage/database.config';
import { FIXFLOW_LOCK } from './storage/postgres.store';

async function migrate(client:PoolClient):Promise<void> {
  await client.query('BEGIN');
  await client.query('SELECT pg_advisory_xact_lock($1)',[FIXFLOW_LOCK]);
  await client.query('CREATE SCHEMA IF NOT EXISTS fixflow');
  await client.query('REVOKE ALL ON SCHEMA fixflow FROM PUBLIC');
  await client.query('CREATE TABLE IF NOT EXISTS fixflow.schema_migrations (version text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())');
  await client.query('ALTER TABLE fixflow.schema_migrations ENABLE ROW LEVEL SECURITY');
  await client.query('REVOKE ALL ON fixflow.schema_migrations FROM PUBLIC');
  const directory=resolve(process.cwd(),'supabase','migrations');
  const files=readdirSync(directory).filter(name=>/^\d{14}_[a-z0-9_]+\.sql$/.test(name)).sort();
  for(const file of files) {
    const sql=readFileSync(resolve(directory,file),'utf8');
    const checksum=createHash('sha256').update(sql.replace(/\r\n/g,'\n')).digest('hex');
    const existing=await client.query('SELECT checksum FROM fixflow.schema_migrations WHERE version=$1',[file]);
    if(existing.rowCount) {
      if(existing.rows[0].checksum!==checksum) throw new Error(`Applied migration ${file} has changed; add a new migration instead`);
      console.log(`Already applied: ${file}`);continue;
    }
    await client.query(sql);
    await client.query('INSERT INTO fixflow.schema_migrations(version,checksum) VALUES ($1,$2)',[file,checksum]);
    console.log(`Applied: ${file}`);
  }
  await client.query('COMMIT');
}

async function provisionUser(client:PoolClient):Promise<void> {
  const password=process.env.FIXFLOW_DB_PASSWORD;
  if(!password || password.length<16 || password.length>128 || password.includes('\0')) throw new Error('Set FIXFLOW_DB_PASSWORD to a unique database password of 16-128 characters');
  await client.query('BEGIN');
  const existing=await client.query("SELECT 1 FROM pg_roles WHERE rolname='fixflow_app'");
  if(existing.rowCount) throw new Error('fixflow_app already exists; refusing to change an existing database login');
  const statement=await client.query("SELECT format('CREATE ROLE fixflow_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD %L', $1::text) AS sql",[password]);
  await client.query(statement.rows[0].sql);
  await client.query('GRANT fixflow_backend TO fixflow_app');
  await client.query('COMMIT');
  console.log('Created restricted login fixflow_app. Configure DATABASE_URL with this login and keep its password private.');
}

async function main():Promise<void> {
  const action=process.argv[2];
  if(!['migrate','check','provision-user'].includes(action)) throw new Error('Choose migrate, check or provision-user');
  const url=action==='check'?process.env.DATABASE_URL:(process.env.DATABASE_MIGRATION_URL || process.env.DATABASE_URL);
  const pool=new Pool(databaseConfig(url));
  const client=await pool.connect();
  try {
    if(action==='migrate') await migrate(client);
    else if(action==='provision-user') await provisionUser(client);
    else {
      const result=await client.query("SELECT (SELECT count(*) FROM fixflow.users)::int AS users,(SELECT count(*) FROM fixflow.requests)::int AS requests,(SELECT count(*) FROM fixflow.counters)::int AS counters");
      if(result.rows[0].counters!==5) throw new Error('Incomplete database metadata');
      console.log('Database connected; FixFlow schema is available:',JSON.stringify(result.rows[0]));
    }
  } catch(error) {await client.query('ROLLBACK').catch(()=>undefined);throw error;}
  finally {client.release();await pool.end();}
}
void main().catch(error=>{
  // Do not expose connection URIs, passwords, PostgreSQL row values or SQL diagnostics.
  const code=(error as {code?:string})?.code;
  const message=error instanceof Error && !code ? error.message : 'Database command failed; check connection, permissions and migration state';
  console.error(message);process.exitCode=1;
});
