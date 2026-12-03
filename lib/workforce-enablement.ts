import {reconcileCents} from './reconcile-cents.ts';
import {createHash} from 'node:crypto';
import {transaction} from './database.ts';
import {sharedEvaluation} from './shared-evaluation.ts';
import {workforceCases} from './workforce-cases.ts';
import {localProvider} from './local-provider.ts';
import type {Actor} from './workflow.ts';

// Entrada de operador. A atividade é consultiva e usa somente o caso fixo da identidade.
export async function evaluateEmployee(actor:Actor,parentId:string,subject:string,stage:'deliver'|'review'|'coordinate'){
  const item=workforceCases.get(subject);
  if(!item||(!['deliver','review','coordinate'].includes(stage)||(stage==='coordinate'&&subject!=='BE-01'))||actor.role!=='fundador'||process.env.BAI_APPROVED_LOCAL_MODEL!=='qwen3:4b')throw Error('ENROLLMENT_DENIED');
  const structured=subject==='BE-01'||subject==='CAP-01';
  const recommendation=subject==='BE-01'?'MANTER_EFEITO_UNICO':'COBRAR_RESIDUAL';
  const choices=stage==='coordinate'?['Criar uma chave diferente para cada tentativa','Usar a mesma chave para as duas tentativas']:stage==='review'?['DIVERGENTE','CONFORME']:
    structured?[recommendation,subject==='BE-01'?'REPETIR_EFEITO':'DAR_QUITACAO']:item.choices;
  const provider=localProvider(Number(process.env.BAI_LOCAL_MODEL_PORT),'qwen3:4b',{choices});
  const agentId=stage==='coordinate'?'ARC-01':stage==='deliver'?subject:'REV-01';
  const capability=stage==='coordinate'?'integration.coordinate.synthetic':stage==='deliver'?item.capability:'review.inspect.synthetic';
  const protocol=structured?'v817':'v816';
  const key=[protocol,subject,stage].join('.');
  const mandateId=parentId+'.'+key;
  const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
  const {taskId,expiresAt,answer,proof,numeric}=await transaction(async db=>{
    const {rows:[job]}=await db.query(`SELECT j.*,t.version,t.state AS task_state FROM pilot_jobs j
      JOIN tasks t ON j.task_id=t.id JOIN accounts a ON a.id=j.issuer JOIN pilot_policy p ON p.capability=j.capability
      WHERE j.id=$1 AND j.issuer=$2 AND a.role='fundador' AND j.agent_id='Rex' AND j.state='review'
      AND j.result->>'validation'='verified_structured_fields' AND j.result->>'proposal'='request_evidence'
      AND j.task_version=t.version AND t.state='registrada' AND j.expires_at>clock_timestamp() AND p.enabled
      AND EXISTS(SELECT 1 FROM pilot_jobs c WHERE c.parent_mandate=j.id AND c.issuer=j.issuer)
      FOR UPDATE OF j,t`,[parentId,actor.id]);
    if(!job)throw Error('ROUTE_DENIED');
    const previous=await db.query('SELECT 1 FROM audit_events WHERE task_id=$1 AND action=$2',[job.task_id,key+'.reserve']);
    if(previous.rowCount)throw Error('BUDGET_EXHAUSTED');
    let answer='',proof='',numeric='';
    if(subject==='BE-01'&&stage==='deliver'){
      const coordination=await db.query('SELECT 1 FROM audit_events WHERE task_id=$1 AND action=$2',[job.task_id,'v817.BE-01.coordinate.validated']);
      if(!coordination.rowCount)throw Error('COORDINATION_REQUIRED');
      // Parent and task are locked. Both attempts use the very same effect key.
      const effect=async()=>db.query(`INSERT INTO audit_events(task_id,actor,action,evidence,to_state)
        SELECT $1,$2,'v817.BE-01.effect',$3,'registrada' WHERE NOT EXISTS(
          SELECT 1 FROM audit_events WHERE task_id=$1 AND action='v817.BE-01.effect' AND evidence=$3)`,[job.task_id,actor.id,mandateId]);
      const attempts=[(await effect()).rowCount,(await effect()).rowCount];
      numeric=attempts.filter(n=>n===1).length+'/'+attempts.filter(n=>n===0).length;
      proof='Duas solicitações com mesma chave. Linhas inseridas por tentativa: '+JSON.stringify(attempts)+'. Registrar um único efeito e ignorar repetição.';
    }
    if(subject==='CAP-01'&&stage==='deliver'){
      const due={id:'C1',currency:'BRL',period:'novembro',cents:120};
      const paid={id:'C1',currency:'BRL',period:'novembro',cents:90};
      if(due.id!==paid.id||due.currency!==paid.currency||due.period!==paid.period)throw Error('RECONCILIATION_CONFLICT');
      const {matched,residual}=reconcileCents(due.cents,paid.cents);
      numeric=matched+'/'+residual;
      proof='C1 BRL novembro: devido '+due.cents+', pago '+paid.cents+', conciliado '+matched+', residual a receber '+residual+' centavos.';
    }
    if(stage==='review'){
      const delivery=await db.query('SELECT evidence FROM audit_events WHERE task_id=$1 AND action=$2',[job.task_id,protocol+'.'+subject+'.deliver.validated']);
      if(delivery.rowCount!==1)throw Error('REVIEW_INPUT_DENIED');
      const entry=JSON.parse(delivery.rows[0].evidence);
      answer=entry.answer;
      if(structured){numeric=entry.numeric;proof=entry.proof;
        if(numeric!==item.expected||!proof)throw Error('REVIEW_INPUT_DENIED');
        answer=numeric+' · '+answer;
      }
      if(!structured&&answer!==item.expected)throw Error('REVIEW_INPUT_DENIED');
    }
    const evidence={mandateId,agentId,capability,source:agentId+'.md',caseHash:hash(item.task),remaining:0,model:provider.localModelId};
    await db.query("INSERT INTO audit_events(task_id,actor,action,evidence,to_state) VALUES($1,$2,$3,$4,'registrada')",[job.task_id,actor.id,key+'.reserve',JSON.stringify(evidence)]);
    return {taskId:job.task_id,expiresAt:job.expires_at.getTime(),answer,proof,numeric};
  });
  const events:Readonly<Record<string,string|number>>[]=[];
  const bound=sharedEvaluation(provider,e=>events.push(e),stage==='review'?{subject,answer}:undefined,proof)(mandateId,
    {taskId,agentId,capabilities:[capability],expiresAt,maxCalls:1});
  let output='';
  try{
    const result=await bound(JSON.stringify({source:agentId+'.md',capability}));
    output=result.proposal.trim();
  }finally{
    const valid=stage==='coordinate'?output==='Usar a mesma chave para as duas tentativas':stage==='review'?output==='CONFORME':
      structured?numeric===item.expected&&output===recommendation:output===item.expected;
    await transaction(async db=>{
      const live=await db.query(`SELECT 1 FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id JOIN pilot_policy p ON p.capability=j.capability
        WHERE j.id=$1 AND j.issuer=$2 AND j.state='review' AND j.task_version=t.version AND t.state='registrada'
        AND p.enabled AND j.expires_at>clock_timestamp() FOR SHARE OF j,t,p`,[parentId,actor.id]);
      const accepted=valid&&live.rowCount===1;
      await db.query("INSERT INTO audit_events(task_id,actor,action,evidence,to_state) SELECT id,$2,$3,$4,state FROM tasks WHERE id=$1",
        [taskId,actor.id,key+(accepted?'.validated':'.rejected'),JSON.stringify({mandateId,agentId,source:agentId+'.md',
          answer:output,proof,numeric,outputHash:hash(output),events})]);
      if(!accepted)output='';
    });
  }
  if(!output)throw Error(stage.toUpperCase()+'_REJECTED');
  return {mandateId,agentId,subject,output,numeric,proof,skill:item.skill};
}
