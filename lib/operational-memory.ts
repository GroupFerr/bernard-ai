import type {PoolClient} from 'pg';
import type {Facts} from './pilot-grounding.ts';

type Scope={mandateId:string;taskId:string;agentId:string;issuer:string;capability:string;version:number};
type Memory={facts:Facts;source:string;offerId:string;taskVersion:number;model:string;guidanceSha256:string};

// Somente o worker vincula o escopo usando a linha de mandato já admitida pelo Guardian.
export function operationalMemory(scope:Scope){
  const keys=[scope.mandateId,scope.taskId,scope.agentId,scope.issuer,scope.capability,scope.version];
  const permitted=`j.id=$1 AND j.task_id=$2 AND j.agent_id=$3 AND j.issuer=$4
    AND j.capability=$5 AND j.task_version=$6 AND j.mode='generative'
    AND j.expires_at>clock_timestamp() AND t.id=j.task_id AND t.version=j.task_version
    AND t.assigned=j.agent_id AND t.state='registrada' AND o.id=t.offer_id AND o.author=j.issuer
    AND EXISTS(SELECT 1 FROM pilot_policy p WHERE p.capability=j.capability AND p.enabled)`;
  return {
    async reserve(db:PoolClient,entry:Memory){
      const saved=await db.query(`UPDATE pilot_jobs j SET calls=1,state='blocked',reason='reserved_inference',
        evidence=$7,finished_at=now() FROM tasks t,offers o WHERE ${permitted}
        AND j.calls=0 AND j.state='queued' AND j.evidence IS NULL
        AND o.source=($7::jsonb->>'source') AND o.id::text=($7::jsonb->>'offerId')
        AND j.task_version=($7::jsonb->>'taskVersion')::integer`,[...keys,entry]);
      if(saved.rowCount!==1)throw Error('MEMORY_WRITE_DENIED');
    },
    async recover(db:PoolClient,requestedMandate=scope.mandateId):Promise<Memory>{
      if(requestedMandate!==keys[0])throw Error('MEMORY_READ_DENIED');
      const result=await db.query(`SELECT j.evidence FROM pilot_jobs j,tasks t,offers o WHERE ${permitted}
        AND j.calls=1 AND j.state='blocked' AND j.reason='reserved_inference'
        AND j.evidence->>'source'=o.source AND j.evidence->>'offerId'=o.id::text
        AND j.evidence->>'taskVersion'=j.task_version::text`,keys);
      if(result.rowCount!==1)throw Error('MEMORY_READ_DENIED');
      return result.rows[0].evidence;
    }
  };
}
