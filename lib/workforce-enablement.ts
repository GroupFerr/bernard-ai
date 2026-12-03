import {createHash} from 'node:crypto';
import {transaction} from './database.ts';
import {sharedEvaluation} from './shared-evaluation.ts';
import {workforceCases} from './workforce-cases.ts';
import {localProvider} from './local-provider.ts';
import type {Actor} from './workflow.ts';

// Entrada de operador. A atividade é consultiva e usa somente o caso fixo da identidade.
export async function evaluateEmployee(actor:Actor,parentId:string,subject:string,stage:'deliver'|'review'){
  const item=workforceCases.get(subject);
  if(!item||!['deliver','review'].includes(stage)||actor.role!=='fundador'||process.env.BAI_APPROVED_LOCAL_MODEL!=='qwen3:4b')throw Error('ENROLLMENT_DENIED');
  const provider=localProvider(Number(process.env.BAI_LOCAL_MODEL_PORT),'qwen3:4b',{choices:stage==='review'?['DIVERGENTE','CONFORME']:item.choices});
  const agentId=stage==='deliver'?subject:'REV-01';
  const capability=stage==='deliver'?item.capability:'review.inspect.synthetic';
  const key=['v816',subject,stage].join('.');
  const mandateId=parentId+'.'+key;
  const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
  const {taskId,expiresAt,answer}=await transaction(async db=>{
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
    let answer='';
    if(stage==='review'){
      const delivery=await db.query('SELECT evidence FROM audit_events WHERE task_id=$1 AND action=$2',[job.task_id,'v816.'+subject+'.deliver.validated']);
      if(delivery.rowCount!==1)throw Error('REVIEW_INPUT_DENIED');
      answer=JSON.parse(delivery.rows[0].evidence).answer;
      if(answer!==item.expected)throw Error('REVIEW_INPUT_DENIED');
    }
    const evidence={mandateId,agentId,capability,source:agentId+'.md',caseHash:hash(item.task),remaining:0,model:provider.localModelId};
    await db.query("INSERT INTO audit_events(task_id,actor,action,evidence,to_state) VALUES($1,$2,$3,$4,'registrada')",[job.task_id,actor.id,key+'.reserve',JSON.stringify(evidence)]);
    return {taskId:job.task_id,expiresAt:job.expires_at.getTime(),answer};
  });
  const events:Readonly<Record<string,string|number>>[]=[];
  const bound=sharedEvaluation(provider,e=>events.push(e),stage==='review'?{subject,answer}:undefined)(mandateId,
    {taskId,agentId,capabilities:[capability],expiresAt,maxCalls:1});
  let output='';
  try{
    const result=await bound(JSON.stringify({source:agentId+'.md',capability}));
    output=result.proposal.trim();
  }finally{
    const valid=output===(stage==='deliver'?item.expected:'CONFORME');
    await transaction(async db=>{
      const live=await db.query(`SELECT 1 FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id JOIN pilot_policy p ON p.capability=j.capability
        WHERE j.id=$1 AND j.issuer=$2 AND j.state='review' AND j.task_version=t.version AND t.state='registrada'
        AND p.enabled AND j.expires_at>clock_timestamp() FOR SHARE OF j,t,p`,[parentId,actor.id]);
      const accepted=valid&&live.rowCount===1;
      await db.query("INSERT INTO audit_events(task_id,actor,action,evidence,to_state) SELECT id,$2,$3,$4,state FROM tasks WHERE id=$1",
        [taskId,actor.id,key+(accepted?'.validated':'.rejected'),JSON.stringify({mandateId,agentId,source:agentId+'.md',
          answer:accepted?output:undefined,outputHash:hash(output),events})]);
      if(!accepted)output='';
    });
  }
  if(!output)throw Error('DELIVERY_REJECTED');
  return {mandateId,agentId,subject,output,skill:item.skill};
}
