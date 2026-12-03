import 'server-only';
import {pool} from './database';
import {current} from './session';
import {redirect} from 'next/navigation';
export type Person = {id:string; name:string; position:string; division:string|null; supervisor:string; floor:number; qualification:string|null; latest:{state:string,reason:string|null,task:string,mode:string}|null; deterministic_verified:boolean; pilot_enabled:boolean};
export type Assignment = {id:string; title:string; state:string; assigned:string};
export async function readHeadquarters() {
  if (!await current()) redirect('/');
  const client = await pool.connect();
  try {
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const people = await client.query<Person>(`SELECT w.id,w.name,w.position,w.division,w.supervisor,w.floor,w.qualification,
      (SELECT json_build_object('state',j.state,'reason',j.reason,'task',t.state,'mode',j.mode)
       FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id WHERE j.agent_id=w.id ORDER BY j.created_at DESC,j.id DESC LIMIT 1) AS latest,
      EXISTS(SELECT 1 FROM pilot_jobs j WHERE j.agent_id=w.id AND j.calls=1 AND j.mode='deterministic' AND j.state='review') AS deterministic_verified,
      (w.id='COM-01' AND EXISTS(SELECT 1 FROM pilot_policy WHERE capability='offer.inspect.v1' AND enabled)) AS pilot_enabled
      FROM workforce w ORDER BY w.name`);
    const divisions = await client.query<{name:string}>('SELECT name FROM divisions ORDER BY name');
    const tasks = await client.query<Assignment>('SELECT t.id,o.title,t.state,t.assigned FROM tasks t JOIN offers o ON o.id=t.offer_id ORDER BY t.updated_at DESC LIMIT 100');
    await client.query('COMMIT');
    return {people:people.rows, divisions:divisions.rows.map(d=>d.name), tasks:tasks.rows, asOf:new Date().toISOString()};
  } catch(error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {client.release();}
}
