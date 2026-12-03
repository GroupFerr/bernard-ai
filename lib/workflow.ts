import {randomUUID} from 'node:crypto';
import type {PoolClient} from 'pg';
import {transaction} from './database.ts';
export type Actor={id:string,login:string,role:'fundador'|'analista'|'revisor'};
export class InputError extends Error {}
export function field(value:unknown,max:number){
 if(typeof value!=='string'||!value.trim()||value.trim().length>max)throw new InputError('Revise os campos e seus limites.');
 return value.trim();
}
export async function registerOffer(actor:Actor,title:string,source:string,requestId:string=randomUUID()){
 return transaction(db=>registerOfferInTransaction(db,actor,title,source,requestId));
}
export async function registerOfferInTransaction(db:PoolClient,actor:Actor,title:string,source:string,requestId:string){
 if(actor.role==='revisor')throw new InputError('Seu papel permite apenas revisão.');
 if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(requestId))throw new InputError('Identificador de registro inválido.');
 const cleanTitle=field(title,160),cleanSource=field(source,500);
  const offer=await db.query('INSERT INTO offers(id,title,source,author) VALUES($1,$2,$3,$4) ON CONFLICT(id) DO NOTHING RETURNING id',[requestId,cleanTitle,cleanSource,actor.id]);
  if(!offer.rowCount){
   const previous=await db.query('SELECT t.id FROM offers o JOIN tasks t ON t.offer_id=o.id WHERE o.id=$1 AND o.author=$2 AND o.title=$3 AND o.source=$4',[requestId,actor.id,cleanTitle,cleanSource]);
   if(!previous.rowCount)throw new InputError('O registro mudou. Reabra o formulário.');
   return String(previous.rows[0].id);
  }
  const task=await db.query('INSERT INTO tasks(offer_id) VALUES($1) RETURNING id',[offer.rows[0].id]);
  const id:string=task.rows[0].id;
  await db.query("INSERT INTO audit_events(task_id,actor,action,evidence,to_state) VALUES($1,$2,'registrar',$3,'registrada')",[id,actor.id,source]);return id;
}
const routes={
 analisar:['registrada','analisada','COM-01'],encaminhar:['analisada','em_revisao','REV-01'],
 revisar:['em_revisao','aguarda_aceite','Presidência'],devolver:['em_revisao','registrada','COM-01'],
 aprovar:['aguarda_aceite','aprovada','Presidência'],recusar:['aguarda_aceite','recusada','Presidência']
} as const;
export async function transition(actor:Actor,id:string,action:string,version:number,evidence:string){
 if(!Object.hasOwn(routes,action)||!Number.isSafeInteger(version)||!/^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/i.test(id))throw new InputError('Comando inválido.');
 const note=field(evidence,2000);const [before,after,assigned]=routes[action as keyof typeof routes];
 return transaction(async db=>{
  const result=await db.query('SELECT t.*,o.author FROM tasks t JOIN offers o ON o.id=t.offer_id WHERE t.id=$1 FOR UPDATE OF t',[id]);
  const t=result.rows[0];if(!t||t.version!==version||t.state!==before)throw new InputError('A etapa mudou. Atualize a tarefa.');
  const pilot=await db.query("SELECT state FROM pilot_jobs WHERE task_id=$1 AND mode='generative'",[id]);
  if(pilot.rowCount && pilot.rows[0].state!=='review')throw new InputError('A proposta generativa ainda não passou pela validação factual.');
  if(action==='analisar'||action==='encaminhar'){
    if(actor.id!==t.author||actor.role==='revisor')throw new InputError('Somente o autor pode preparar esta análise.');
  }else if(action==='revisar'||action==='devolver'){
    if(actor.role!=='revisor'||actor.id===t.author)throw new InputError('Necessário revisor humano distinto do autor.');
  }else if(actor.role!=='fundador'||actor.id===t.reviewer)throw new InputError('Decisão reservada à Presidência.');
  await db.query("UPDATE tasks SET state=$2,assigned=$3,updated_at=now(),version=version+1,analysis=CASE WHEN $4='analisar' THEN $5 ELSE analysis END,reviewer=CASE WHEN $4='revisar' THEN $6::uuid ELSE reviewer END WHERE id=$1",[id,after,assigned,action,note,actor.id]);
  await db.query('INSERT INTO audit_events(task_id,actor,action,evidence,from_state,to_state) VALUES($1,$2,$3,$4,$5,$6)',[id,actor.id,action,note,before,after]);
 });
}
