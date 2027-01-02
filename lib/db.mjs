import pg from 'pg';
let pool;
export function getPool(){
  if(!process.env.DATABASE_URL) throw Object.assign(new Error('Database is not configured'),{statusCode:503});
  if(!pool) pool=new pg.Pool({connectionString:process.env.DATABASE_URL,max:4,connectionTimeoutMillis:6000,idleTimeoutMillis:10000});
  return pool;
}
