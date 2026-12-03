import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {randomUUID} from 'node:crypto';
import {transition} from '../lib/workflow.ts';
import {pool} from '../lib/database.ts';
import {enqueuePilot,runNextPilot} from '../lib/pilot.ts';

test('PostgreSQL: inferência local válida e rejeição factual controlada conservam orçamento',async()=>{
  assert.match(process.env.PGDATABASE||'',/^bai_(?:test|browser)_\d+$/);
  const realPort=process.env.BAI_LOCAL_MODEL_PORT;
  let fixtureCalls=0;
  const fixture=http.createServer((req,res)=>{
    fixtureCalls++;
    req.resume();
    const claims={durationDays:'7',start:'unknown',end:'unknown',asOf:'unknown',eligibility:'unknown',reversals:'unknown',temporalState:'active'};
    res.end(JSON.stringify({model:'qwen3:4b',choices:[{message:{content:JSON.stringify({claims,proposal:'request_evidence'})}}]}));
  });
  try{
    fixture.listen(0,'127.0.0.1');await once(fixture,'listening');
    const actor=(await pool.query("SELECT id,role FROM accounts WHERE role='fundador'")).rows[0];
    for(const valid of [true,false]){
      process.env.BAI_LOCAL_MODEL_PORT=valid?realPort:String(fixture.address().port);
      const key=randomUUID();
      const id=await enqueuePilot(actor,key,'generative');
      assert.equal(await runNextPilot(actor),valid?'review':'blocked');
      assert.equal(await enqueuePilot(actor,key,'generative'),id);
      assert.equal(await runNextPilot(actor),'empty');
      const [job]=(await pool.query('SELECT j.*,t.state AS task_state,t.version,t.offer_id FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id WHERE j.id=$1',[id])).rows;
      assert.equal(job.calls,1);assert.equal(job.mode,'generative');assert.equal(job.evidence.model,'qwen3:4b');
      assert.equal(job.evidence.offerId,job.offer_id);assert.equal(job.evidence.taskVersion,job.version);
      assert.deepEqual(job.evidence.facts,{durationDays:['7']});assert.equal(job.task_state,'registrada');
      const audit=await pool.query('SELECT action FROM audit_events WHERE task_id=$1',[job.task_id]);
      assert.deepEqual(audit.rows,[{action:'registrar'}]);
      if(valid){
        assert.equal(job.state,'review');assert.equal(job.result.claims.temporalState,'unknown');
        assert.equal(job.result.kind,'generative');assert.equal(job.result.review,'required');
      }else{
        assert.equal(job.state,'blocked');assert.equal(job.reason,'factual_rejection');
        await assert.rejects(transition(actor,job.task_id,'analisar',job.version,'Evidência sintética'),/validação factual/);assert.equal(job.result,null);
      }
      console.log(JSON.stringify({provider:valid?'local-real':'invalid-fixture',id,mode:job.mode,calls:job.calls,state:job.state,reason:job.reason,taskState:job.task_state,evidence:job.evidence}));
    }
    assert.equal(fixtureCalls,1);
  }finally{fixture.closeAllConnections();fixture.close();await pool.end();}
});
