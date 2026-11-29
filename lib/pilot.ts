import {pool,transaction} from './database.ts';
import {registerOffer,InputError,type Actor} from './workflow.ts';
import {createTrustedDispatch,pilotCapability} from './trusted-dispatch.ts';
import {pilotContext} from './pilot-context.ts';

const title='Oferta sintética · piloto de Lia';
const source='Fixture interna V8 · sem integração comercial';
const denied=()=>new InputError('Piloto reservado ao fundador autenticado.');
async function checkFounder(actor:Actor) {
  if(actor.role!=='fundador'||!(await pool.query("SELECT 1 FROM accounts WHERE id=$1 AND role='fundador'",[actor.id])).rowCount) throw denied();
}

export async function enqueuePilot(actor:Actor,requestId:string){
  await checkFounder(actor);
  const taskId=await registerOffer(actor,title,source,requestId);
  return transaction(async db=>{
    await db.query(`INSERT INTO pilot_jobs(task_id,issuer,agent_id,capability,task_version)
      SELECT t.id,$2,t.assigned,$3,t.version FROM tasks t JOIN offers o ON o.id=t.offer_id
      WHERE t.id=$1 AND t.state='registrada' AND t.assigned='COM-01' AND o.author=$2 AND o.source=$4
      ON CONFLICT(task_id) DO NOTHING`,[taskId,actor.id,pilotCapability,source]);
    const saved=await db.query('SELECT id FROM pilot_jobs WHERE task_id=$1 AND issuer=$2',[taskId,actor.id]);
    if(!saved.rowCount)throw new InputError('Tarefa indisponível para o piloto.');
    return String(saved.rows[0].id);
  });
}

export async function cancelPilot(actor:Actor,id:string) {
  await checkFounder(actor);
  const result=await pool.query("UPDATE pilot_jobs SET state='cancelled',reason='human_stop',finished_at=now() WHERE id=$1 AND issuer=$2 AND state='queued'",[id,actor.id]);
  return result.rowCount===1;
}

export async function setPilotEnabled(actor:Actor,enabled:boolean) {
  await checkFounder(actor);
  await transaction(async db=>{
    const changed=await db.query('UPDATE pilot_policy SET enabled=$1,changed_by=$2,changed_at=now() WHERE capability=$3 AND enabled<>$1',
      [enabled,actor.id,pilotCapability]);
    if(changed.rowCount)await db.query('INSERT INTO pilot_policy_events(actor,enabled) VALUES($1,$2)',[actor.id,enabled]);
  });
}

// Uma unidade finita, local e sem efeitos externos. O lock termina com a transação,
// inclusive se o processo morrer. A retomada só repete uma leitura determinística.
export async function runNextPilot(actor:Actor) {
  await checkFounder(actor);
  return transaction(async db=>{
    const lock=await db.query('SELECT pg_try_advisory_xact_lock(440008) AS acquired');
    if(!lock.rows[0].acquired)return 'busy';
    const policy=await db.query('SELECT enabled FROM pilot_policy WHERE capability=$1 FOR SHARE',[pilotCapability]);
    if(policy.rows[0]?.enabled!==true)return 'paused';
    const next=await db.query(`SELECT j.*,j.expires_at>clock_timestamp() AS valid,t.state AS task_state,t.version,t.assigned,o.source,o.title,o.author
      FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id JOIN offers o ON o.id=t.offer_id
      WHERE j.state='queued' AND j.issuer=$1 ORDER BY j.created_at,j.id LIMIT 1 FOR UPDATE OF j,t`,[actor.id]);
    if(!next.rowCount)return 'empty';
    const job=next.rows[0];
    if(!job.valid || job.task_version!==job.version || job.task_state!=='registrada' || job.calls!==0 ||
       job.assigned!==job.agent_id || job.author!==actor.id || job.title!==title || job.source!==source){
      await db.query("UPDATE pilot_jobs SET state='blocked',reason='stale_or_invalid_mandate',finished_at=now() WHERE id=$1",[job.id]);
      return 'blocked';
    }
    const ask=createTrustedDispatch(request=>{
      const context=pilotContext(request.agentId,job.capability);
      return {kind:'deterministic',taskId:request.taskId,taskVersion:job.version,offerTitle:job.title,
        observation:'Fonte sintética interna. Elegibilidade, atribuição e reversões aguardam evidência humana.',
        provenance:context,review:'required',executor:request.agentId};
    })(job.id,{agentId:job.agent_id,taskId:job.task_id,capabilities:[job.capability],
      expiresAt:job.expires_at.getTime(),maxCalls:1-job.calls});
    const result=ask(JSON.stringify({capability:pilotCapability,arguments:{}}));
    await db.query("UPDATE pilot_jobs SET state='review',calls=calls+1,result=$2,finished_at=now() WHERE id=$1",[job.id,result]);
    return 'review';
  });
}
