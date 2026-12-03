import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {pool} from '../lib/database.ts';
import {enqueueRex,runNextPilot,routeRexRecommendation,proposeFromMemory,cancelPilot} from '../lib/pilot.ts';
import {operationalMemory} from '../lib/operational-memory.ts';
import {pilotContext} from '../lib/pilot-context.ts';

test('Rex usa inferência local real e encaminha pesquisa autorizada em mandato separado',async()=>{
  assert.match(process.env.PGDATABASE||'',/^bai_test_\d+$/);
  try{
    const accounts=(await pool.query('SELECT id,role FROM accounts')).rows;
    const founder=accounts.find(a=>a.role==='fundador'),analyst=accounts.find(a=>a.role==='analista');
    const key=randomUUID(),id=await enqueueRex(founder,key);
    assert.equal(await enqueueRex(founder,key),id);
    await assert.rejects(routeRexRecommendation(founder,id));
    assert.equal(await runNextPilot(founder),'review');
    const {rows:[rex]}=await pool.query('SELECT * FROM pilot_jobs WHERE id=$1',[id]);
    assert.equal(rex.agent_id,'Rex');assert.equal(rex.calls,1);assert.equal(rex.result.executor,'Rex');
    assert.equal(rex.result.model,'qwen3:4b');assert.equal(rex.result.claims.durationDays,'7');
    assert.equal(rex.result.claims.temporalState,'unknown');assert.equal(rex.result.proposal,'request_evidence');
    assert.equal(rex.evidence.guidanceSha256,pilotContext('Rex',rex.capability).excerptSha256);
    await assert.rejects(routeRexRecommendation(analyst,id));
    const [child,replay]=await Promise.all([routeRexRecommendation(founder,id),routeRexRecommendation(founder,id)]);
    assert.equal(child,replay);
    const {rows:[lia]}=await pool.query('SELECT j.*,t.state AS task_state FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id WHERE j.parent_mandate=$1',[id]);
    assert.equal(lia.agent_id,'COM-01');assert.equal(lia.id,child);assert.equal(lia.state,'queued');
    assert.equal(lia.calls,0);assert.equal(lia.task_state,'registrada');
    const scope={mandateId:id,taskId:rex.task_id,agentId:'Rex',issuer:founder.id,capability:rex.capability,version:rex.task_version};
    let calls=0;
    await assert.rejects(proposeFromMemory(operationalMemory(scope),child,{localModelId:'instrumentado',async propose(){calls++;}},'',''),/MEMORY_READ_DENIED/);
    assert.equal(calls,0);
    const audit=await pool.query('SELECT actor,action,evidence FROM audit_events WHERE task_id=$1 ORDER BY seq',[rex.task_id]);
    assert.deepEqual(audit.rows.map(r=>r.action),['registrar','delegar']);
    assert.equal(audit.rows[1].actor,founder.id);assert.ok(audit.rows[1].evidence.includes(child));
    console.log(JSON.stringify({rex:id,task:rex.task_id,model:rex.result.model,source:rex.evidence.source,guidanceHash:rex.evidence.guidanceSha256,proposal:rex.result.proposal,claims:rex.result.claims,child,state:lia.state,foreignDeliveries:calls}));
    await cancelPilot(founder,child);
  }finally{await pool.end();}
});
