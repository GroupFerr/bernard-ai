import 'server-only';
import {cookies} from 'next/headers';
import {randomBytes,createHash} from 'node:crypto';
import {pool} from './database';
import {matches} from './password';
import type {Actor} from './workflow';
const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
const cookie='bai_session';
export async function current():Promise<Actor|null>{
 const value=(await cookies()).get(cookie)?.value;if(!value)return null;
 const r=await pool.query('SELECT a.id,a.login,a.role FROM sessions s JOIN accounts a ON a.id=s.actor WHERE s.digest=$1 AND expires_at>now()',[hash(value)]);return r.rows[0]||null;
}
export async function authenticate(login:string,password:string){
 if(!/^[a-z0-9._-]{3,48}$/.test(login)||password.length>128)return false;
 const gate=await pool.query("INSERT INTO login_attempts(bucket,attempts,since) VALUES($1,1,now()) ON CONFLICT(bucket) DO UPDATE SET attempts=CASE WHEN login_attempts.since<now()-interval '10 minutes' THEN 1 ELSE login_attempts.attempts+1 END,since=CASE WHEN login_attempts.since<now()-interval '10 minutes' THEN now() ELSE login_attempts.since END RETURNING attempts",[hash(login)]);
 if(gate.rows[0].attempts>8)return false;
 const r=await pool.query('SELECT id,password_hash FROM accounts WHERE login=$1',[login]);
 const valid=await matches(password,r.rows[0]?.password_hash||'00000000000000000000000000000000:'+('00'.repeat(64)));
 if(!valid||!r.rowCount)return false;
 const token=randomBytes(32).toString('hex');
 await pool.query("INSERT INTO sessions VALUES($1,$2,now()+interval '4 hours')",[hash(token),r.rows[0].id]);
 await pool.query('DELETE FROM login_attempts WHERE bucket=$1',[hash(login)]);
 (await cookies()).set(cookie,token,{httpOnly:true,sameSite:'strict',path:'/',maxAge:14400});return true;
}
export async function logout(){const jar=await cookies();const token=jar.get(cookie)?.value;if(token)await pool.query('DELETE FROM sessions WHERE digest=$1',[hash(token)]);jar.delete(cookie);}
