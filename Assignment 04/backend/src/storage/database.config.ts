import { readFileSync } from 'node:fs';
import { PoolConfig } from 'pg';

export function databaseConfig(connectionString = process.env.DATABASE_URL): PoolConfig {
  if (!connectionString || connectionString.includes('REPLACE_')) throw new Error('Set DATABASE_URL to your private PostgreSQL connection string');
  let address: URL;
  try { address = new URL(connectionString); } catch { throw new Error('DATABASE_URL must be a valid PostgreSQL URI'); }
  if (!['postgres:','postgresql:'].includes(address.protocol)) throw new Error('DATABASE_URL must use postgres:// or postgresql://');
  // pg lets URI SSL parameters override the ssl object; reject them to keep certificate checks explicit.
  if (['sslmode','sslcert','sslkey','sslrootcert'].some(key => address.searchParams.has(key))) {
    throw new Error('Remove SSL parameters from DATABASE_URL; use DB_SSL and DB_CA_CERT_PATH');
  }
  const mode = process.env.DB_SSL ?? 'verify';
  if (!['verify','disable'].includes(mode)) throw new Error('DB_SSL must be verify or disable');
  if (mode === 'disable' && !['localhost','127.0.0.1','[::1]'].includes(address.hostname)) {
    throw new Error('Disabling database TLS is allowed only for a local test database');
  }
  const max = Number(process.env.DB_POOL_MAX ?? '5');
  if (!Number.isInteger(max) || max < 1 || max > 20) throw new Error('DB_POOL_MAX must be an integer from 1 to 20');
  return {
    connectionString, max, connectionTimeoutMillis:30000, idleTimeoutMillis:300000,
    ssl:mode === 'disable' ? false : {rejectUnauthorized:true,...(process.env.DB_CA_CERT_PATH ? {ca:readFileSync(process.env.DB_CA_CERT_PATH,'utf8')} : {})},
    application_name:'fixflow-assignment-04'
  };
}
