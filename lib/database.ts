import pg from 'pg';
export function openPool() {
  const host = process.env.PGHOST || '127.0.0.1';
  if (!['127.0.0.1','localhost','::1'].includes(host)) throw new Error('Banco fora do ambiente local.');
  return new pg.Pool({host, database:process.env.PGDATABASE || 'bernardoai',user:process.env.PGUSER || 'bai_app',port:Number(process.env.PGPORT || 5432),max:4,connectionTimeoutMillis:3000});
}
export const pool=openPool();
export async function transaction<T>(work:(db:pg.PoolClient)=>Promise<T>):Promise<T>{
  const db=await pool.connect();
  try { await db.query('BEGIN'); const result=await work(db); await db.query('COMMIT');return result; }
  catch(error){await db.query('ROLLBACK');throw error;}finally{db.release();}
}
