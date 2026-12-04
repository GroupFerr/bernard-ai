import {pool} from '../../../lib/database';
import {current} from '../../../lib/session';
export async function GET(_request:Request,{params}:{params:Promise<{id:string}>}){
 if(!await current())return new Response(null,{status:401});
 const {id}=await params;
 if(!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id))return new Response(null,{status:404});
 const {rows:[photo]}=await pool.query('SELECT jpeg FROM opportunity_photos WHERE opportunity=$1',[id]);
 if(!photo)return new Response(null,{status:404});
 return new Response(new Uint8Array(photo.jpeg),{headers:{'Content-Type':'image/jpeg','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
