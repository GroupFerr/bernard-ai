import {pool,transaction} from './database.ts';
import {registerOffer,InputError,type Actor} from './workflow.ts';
import {createTrustedDispatch,pilotCapability} from './trusted-dispatch.ts';
import {pilotContext} from './pilot-context.ts';

import {operationalMemory} from './operational-memory.ts';
import {localProvider} from './local-provider.ts';
import {sourceEvidence,temporalComparison,validateGrounding} from './pilot-grounding.ts';

const syntheticFacts={durationDays:['7']};
const generativeSource='Fixture Lia V8.10 · duração de atribuição: 7 dias';
const title='Oferta sintética · piloto de Lia';
const source='Fixture interna V8 · sem integração comercial';
const denied=()=>new InputError('Piloto reservado ao fundador autenticado.');
async function checkFounder(actor:Actor) {
  if(actor.role!=='fundador'||!(await pool.query("SELECT 1 FROM accounts WHERE id=$1 AND role='fundador'",[actor.id])).rowCount) throw denied();
}

export async function enqueuePilot(actor:Actor,requestId:string,mode:'deterministic'|'generative'='deterministic'){
  const offerSource=mode==='generative'?generativeSource:source;
  await checkFounder(actor);
  const taskId=await registerOffer(actor,title,offerSource,requestId);
  return transaction(async db=>{
    await db.query(`INSERT INTO pilot_jobs(task_id,issuer,agent_id,capability,task_version,mode)
      SELECT t.id,$2,t.assigned,$3,t.version,$5 FROM tasks t JOIN offers o ON o.id=t.offer_id
      WHERE t.id=$1 AND t.state='registrada' AND t.assigned='COM-01' AND o.author=$2 AND o.source=$4
      ON CONFLICT(task_id) DO NOTHING`,[taskId,actor.id,pilotCapability,offerSource,mode]);
    const saved=await db.query('SELECT id FROM pilot_jobs WHERE task_id=$1 AND issuer=$2 AND mode=$3',[taskId,actor.id,mode]);
    if(!saved.rowCount)throw new InputError('Tarefa indisponível para o piloto.');
    return String(saved.rows[0].id);
  });
}

export async function cancelPilot(actor:Actor,id:string) {
  await checkFounder(actor);
  const result=await pool.query("UPDATE pilot_jobs SET state=CASE WHEN calls=0 THEN 'cancelled' ELSE 'blocked' END,reason='human_stop',finished_at=now() WHERE id=$1 AND issuer=$2 AND (state='queued' OR reason='reserved_inference')",[id,actor.id]);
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

// A conexão mantém a exclusão entre workers durante a inferência, sem transação aberta.
export async function runNextPilot(actor:Actor) {
  await checkFounder(actor);
  const lease=await pool.connect();
  let locked=false;
  try{
    locked=(await lease.query('SELECT pg_try_advisory_lock(440010) AS held')).rows[0].held;
    if(!locked)return 'busy';
    return await executeNextPilot(actor);
  }finally{
    try{if(locked)await lease.query('SELECT pg_advisory_unlock(440010)');}
    finally{lease.release(true);}
  }
}

async function executeNextPilot(actor:Actor){
  const outcome=await transaction(async db=>{
    const lock=await db.query('SELECT pg_try_advisory_xact_lock(440008) AS acquired');
    if(!lock.rows[0].acquired)return 'busy';
    const policy=await db.query('SELECT enabled FROM pilot_policy WHERE capability=$1 FOR SHARE',[pilotCapability]);
    if(policy.rows[0]?.enabled!==true)return 'paused';
    const next=await db.query(`SELECT j.*,j.expires_at>clock_timestamp() AS valid,t.offer_id,t.state AS task_state,t.version,t.assigned,o.source,o.title,o.author
      FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id JOIN offers o ON o.id=t.offer_id
      WHERE j.state='queued' AND j.issuer=$1 ORDER BY j.created_at,j.id LIMIT 1 FOR UPDATE OF j,t`,[actor.id]);
    if(!next.rowCount)return 'empty';
    const job=next.rows[0];
    if(!job.valid || job.task_version!==job.version || job.task_state!=='registrada' || job.calls!==0 ||
       job.assigned!==job.agent_id || job.author!==actor.id || job.title!==title || job.source!==(job.mode==='generative'?generativeSource:source)){
      await db.query("UPDATE pilot_jobs SET state='blocked',reason='stale_or_invalid_mandate',finished_at=now() WHERE id=$1",[job.id]);
      return 'blocked';
    }
    if(job.mode==='generative'){
      if(process.env.BAI_APPROVED_LOCAL_MODEL!=='qwen3:4b')return 'unavailable';
      const provider=localProvider(Number(process.env.BAI_LOCAL_MODEL_PORT),'qwen3:4b','grounded');
      const read=createTrustedDispatch(request=>pilotContext(request.agentId,job.capability))
        (job.id,{agentId:job.agent_id,taskId:job.task_id,capabilities:[job.capability],expiresAt:job.expires_at.getTime(),maxCalls:1-job.calls});
      const guidance=read(JSON.stringify({capability:pilotCapability,arguments:{}}));
      const evidence={model:provider.localModelId,offerId:job.offer_id,source:job.source,facts:syntheticFacts,
        guidanceSha256:guidance.excerptSha256,taskVersion:job.version};
      // A interrupção após o commit deixa o mandato bloqueado com saldo zero.
      const memory=operationalMemory({mandateId:job.id,taskId:job.task_id,agentId:job.agent_id,
        issuer:actor.id,capability:job.capability,version:job.version});
      await memory.reserve(db,evidence);
      return {jobId:String(job.id),provider,guidance:guidance.excerpt,memory};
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
  if(typeof outcome==='string')return outcome;
  const {jobId,provider,guidance}=outcome;
  let validated;
  try{
    const {facts}=await transaction(db=>outcome.memory.recover(db));
    const context=JSON.stringify({guidance,facts:sourceEvidence(facts),comparison:temporalComparison(facts)});
    const raw=await provider.propose({title:'Avaliação sintética de atribuição',context},AbortSignal.timeout(90000));
    validated=validateGrounding(facts,raw);
  }catch(error){
    const rejected=error instanceof Error && /^(UNSUPPORTED_CLAIM:|INVALID_GROUNDING_SCHEMA)/.test(error.message);
    await pool.query("UPDATE pilot_jobs SET reason=$2,finished_at=now() WHERE id=$1 AND reason='reserved_inference'",[jobId,rejected?'factual_rejection':error instanceof Error && error.message==='MEMORY_READ_DENIED'?'memory_denied':'provider_failure']);
    return 'blocked';
  }
  return transaction(async db=>{
    const policy=await db.query('SELECT enabled FROM pilot_policy WHERE capability=$1 FOR SHARE',[pilotCapability]);
    const current=await db.query("SELECT j.*,t.version,t.state AS task_state,t.assigned,j.expires_at>clock_timestamp() AS valid FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id WHERE j.id=$1 FOR UPDATE OF j,t",[jobId]);
    const job=current.rows[0];
    if(job.reason!=='reserved_inference')return 'blocked';
    if(!policy.rows[0]?.enabled||!job.valid||job.version!==job.task_version||job.assigned!==job.agent_id||job.task_state!=='registrada'){
      await db.query("UPDATE pilot_jobs SET reason='stale_or_invalid_mandate',finished_at=now() WHERE id=$1",[jobId]);
      return 'blocked';
    }
    const result={kind:'generative',taskId:job.task_id,taskVersion:job.task_version,executor:job.agent_id,model:provider.localModelId,review:'required',...validated};
    await db.query("UPDATE pilot_jobs SET state='review',reason=NULL,result=$2,finished_at=now() WHERE id=$1",[jobId,result]);
    return 'review';
  });
}
