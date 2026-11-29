import 'server-only';
import {pool} from './database';
import {current} from './session';
import {redirect} from 'next/navigation';
export type Person = {id:string; name:string; position:string; division:string|null; supervisor:string; floor:number};
export type Assignment = {id:string; title:string; state:string; assigned:string};
export async function readHeadquarters() {
  if (!await current()) redirect('/');
  const client = await pool.connect();
  try {
    await client.query('BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY');
    const people = await client.query<Person>('SELECT id,name,position,division,supervisor,floor FROM workforce ORDER BY name');
    const divisions = await client.query<{name:string}>('SELECT name FROM divisions ORDER BY name');
    const tasks = await client.query<Assignment>('SELECT t.id,o.title,t.state,t.assigned FROM tasks t JOIN offers o ON o.id=t.offer_id ORDER BY t.updated_at DESC LIMIT 100');
    await client.query('COMMIT');
    return {people:people.rows, divisions:divisions.rows.map(d=>d.name), tasks:tasks.rows, asOf:new Date().toISOString()};
  } catch(error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {client.release();}
}
