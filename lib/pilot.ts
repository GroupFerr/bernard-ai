import {pool,transaction} from './database.ts';
import {registerOfferInTransaction,InputError,type Actor} from './workflow.ts';
import {createTrustedDispatch,pilotCapability} from './trusted-dispatch.ts';
import {pilotContext,type CognitiveProvider} from './pilot-context.ts';

import {operationalMemory} from './operational-memory.ts';
import {localProvider} from './local-provider.ts';
import {sourceEvidence,temporalComparison,validateGrounding} from './pilot-grounding.ts';

const syntheticFacts={durationDays:['7']};
const generativeSource='Fixture Lia V8.10 · duração de atribuição: 7 dias';
const rexTitle='Rex · recomendação sobre oferta sintética';
const title='Oferta sintética · piloto de Lia';
const source='Fixture interna V8 · sem integração comercial';
const denied=()=>new InputError('Piloto reservado ao fundador autenticado.');
async function checkFounder(actor:Actor) {
  if(actor.role!=='fundador'||!(await pool.query("SELECT 1 FROM accounts WHERE id=$1 AND role='fundador'",[actor.id])).rowCount) throw denied();
}

export async function enqueuePilot(actor:Actor,requestId:string,mode:'deterministic'|'generative'='deterministic'){
  await checkFounder(actor);
  return transaction(db=>queue(db,actor,requestId,mode,'COM-01'));
}

async function queue(db:import('pg').PoolClient,actor:Actor,key:string,mode:'generative'|'deterministic',agent:'Rex'|'COM-01',parent:string|null=null){
  const offerSource=mode==='generative'?generativeSource:source;
  const taskId=await registerOfferInTransaction(db,actor,agent==='Rex'?rexTitle:title,offerSource,key);
  const existing=await db.query('SELECT id FROM pilot_jobs WHERE task_id=$1 AND issuer=$2 AND mode=$3 AND agent_id=$4 AND parent_mandate IS NOT DISTINCT FROM $5',[taskId,actor.id,mode,agent,parent]);
  if(existing.rowCount)return String(existing.rows[0].id);
  const assigned=await db.query("UPDATE tasks SET assigned=$2 WHERE id=$1 AND state='registrada' AND version=0 AND NOT EXISTS(SELECT 1 FROM pilot_jobs WHERE task_id=$1) RETURNING version",[taskId,agent]);
  if(!assigned.rowCount)throw new InputError('Mandato incompatível com a tarefa.');
  const job=await db.query('INSERT INTO pilot_jobs(task_id,issuer,agent_id,capability,task_version,mode,parent_mandate) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id',[taskId,actor.id,agent,pilotCapability,assigned.rows[0].version,mode,parent]);
  return String(job.rows[0].id);
}

export async function enqueueRex(actor:Actor,key:string){
  await checkFounder(actor);
  return transaction(db=>queue(db,actor,key,'generative','Rex'));
}

export async function routeRexRecommendation(actor:Actor,mandateId:string){
  await checkFounder(actor);
  return transaction(async db=>{
    const {rows:[job]}=await db.query(`SELECT j.*,t.version,t.state AS task_state FROM pilot_jobs j
      JOIN tasks t ON t.id=j.task_id WHERE j.id=$1 AND j.issuer=$2 AND j.agent_id='Rex' FOR UPDATE OF j,t`,[mandateId,actor.id]);
    if(!job)throw new InputError('Mandato de Rex indisponível.');
    const prior=await db.query('SELECT id FROM pilot_jobs WHERE parent_mandate=$1',[job.id]);
    if(prior.rowCount)return String(prior.rows[0].id);
    const allowed=await db.query('SELECT enabled FROM pilot_policy WHERE capability=$1 FOR SHARE',[pilotCapability]);
    if(!allowed.rows[0]?.enabled||job.expires_at.getTime()<=Date.now()||job.state!=='review'||job.version!==job.task_version||
       job.task_state!=='registrada'||job.result?.validation!=='verified_structured_fields'||job.result.proposal!=='request_evidence')
      throw new InputError('Encaminhamento sem recomendação vigente.');
    const child=await queue(db,actor,job.id,'generative','COM-01',job.id);
    await db.query("INSERT INTO audit_events(task_id,actor,action,evidence,to_state) VALUES($1,$2,'delegar',$3,$4)",[job.task_id,actor.id,'Pesquisa de evidências atribuída a COM-01 · mandato '+child,job.task_state]);
    return child;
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
       job.assigned!==job.agent_id || job.author!==actor.id || job.title!==(job.agent_id==='Rex'?rexTitle:title) || job.source!==(job.mode==='generative'?generativeSource:source)){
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
        ...(job.agent_id==='Rex'?{guidanceSource:guidance.source,guidanceSection:guidance.section}:{}),
        guidanceSha256:guidance.excerptSha256,taskVersion:job.version};
      // A interrupção após o commit deixa o mandato bloqueado com saldo zero.
      const memory=operationalMemory({mandateId:job.id,taskId:job.task_id,agentId:job.agent_id,
        issuer:actor.id,capability:job.capability,version:job.version});
      await memory.reserve(db,evidence);
      return {jobId:String(job.id),provider,guidance:guidance.excerpt,objective:job.agent_id==='Rex'?'Decida se a Presidência deve solicitar evidências para a pesquisa da oferta sintética.':'Avaliação sintética de atribuição',memory};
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
    validated=await proposeFromMemory(outcome.memory,jobId,provider,guidance,outcome.objective);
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

export async function proposeFromMemory(memory:ReturnType<typeof operationalMemory>,requestedMandate:string,provider:CognitiveProvider,guidance:string,objective:string){
    const {facts}=await transaction(db=>memory.recover(db,requestedMandate));
    const context=JSON.stringify({guidance,facts:sourceEvidence(facts),comparison:temporalComparison(facts)});
    const raw=await provider.propose({title:objective,context},AbortSignal.timeout(90000));
    return validateGrounding(facts,raw);
}
