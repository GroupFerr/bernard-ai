import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import http from 'node:http';
import {once} from 'node:events';
import {pool,transaction} from '../lib/database.ts';
import {enqueuePilot,runNextPilot,cancelPilot} from '../lib/pilot.ts';
import {operationalMemory} from '../lib/operational-memory.ts';
import {pilotContext} from '../lib/pilot-context.ts';

test('memória PostgreSQL: escopo, origem, consumo único e entrega ao transporte',async()=>{
  assert.match(process.env.PGDATABASE??'',/^bai_test_\d+$/);
  const received=[];
  const server=http.createServer(async(req,res)=>{
    let body='';for await(const chunk of req)body+=chunk;
    const input=JSON.parse(JSON.parse(body).messages.at(-1).content);
    received.push(JSON.parse(input.context));
    const claims={durationDays:'7',start:'unknown',end:'unknown',asOf:'unknown',eligibility:'unknown',reversals:'unknown',temporalState:'unknown'};
    res.end(JSON.stringify({model:'qwen3:4b',choices:[{message:{content:JSON.stringify({claims,proposal:'request_evidence'})}}]}));
  });
  try{
    server.listen(0,'127.0.0.1');await once(server,'listening');
    process.env.BAI_LOCAL_MODEL_PORT=String(server.address().port);process.env.BAI_APPROVED_LOCAL_MODEL='qwen3:4b';
    const founder=(await pool.query("SELECT id,role FROM accounts WHERE role='fundador'")).rows[0];
    async function setup(){
      const offerId=randomUUID(),id=await enqueuePilot(founder,offerId,'generative');
      const {rows:[job]}=await pool.query('SELECT j.*,o.source FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id JOIN offers o ON o.id=t.offer_id WHERE j.id=$1',[id]);
      return {scope:{mandateId:id,taskId:job.task_id,agentId:job.agent_id,issuer:job.issuer,capability:job.capability,version:job.task_version},
        entry:{offerId,source:job.source,facts:{durationDays:['7']},taskVersion:job.task_version,model:'qwen3:4b',
          guidanceSha256:pilotContext(job.agent_id,job.capability).excerptSha256}};
    }
    const a=await setup(),b=await setup();
    const deniedScopes=[{mandateId:b.scope.mandateId},{taskId:b.scope.taskId},{agentId:'REV-01'},{issuer:randomUUID()},{capability:'review.inspect.synthetic'},{version:1}];
    for(const delta of deniedScopes){
      const target=operationalMemory({...a.scope,...delta});
      await assert.rejects(transaction(db=>target.reserve(db,a.entry)),/MEMORY_WRITE_DENIED/);
    }
    const memory=operationalMemory(a.scope);
    await assert.rejects(transaction(db=>memory.reserve(db,{...a.entry,offerId:b.entry.offerId})),/MEMORY_WRITE_DENIED/);
    await transaction(db=>memory.reserve(db,a.entry));
    assert.deepEqual(await transaction(db=>memory.recover(db)),a.entry);
    await assert.rejects(transaction(db=>memory.reserve(db,a.entry)),/MEMORY_WRITE_DENIED/);
    let deliveries=0;
    async function deliver(target){
      const entry=await transaction(db=>target.recover(db));
      deliveries++;return entry;
    }
    for(const delta of deniedScopes)await assert.rejects(deliver(operationalMemory({...a.scope,...delta})),/MEMORY_READ_DENIED/);
    await cancelPilot(founder,a.scope.mandateId);
    await assert.rejects(deliver(memory),/MEMORY_READ_DENIED/);
    assert.equal(deliveries,0);assert.equal(received.length,0);
    assert.equal(await runNextPilot(founder),'review');
    assert.equal(received.length,1);
    assert.equal(received[0].facts.durationDays.claimValue,'7');
    const {rows:[saved]}=await pool.query('SELECT calls,evidence FROM pilot_jobs WHERE id=$1',[b.scope.mandateId]);
    assert.equal(saved.calls,1);assert.deepEqual(saved.evidence,b.entry);
    assert.equal(createHash('sha256').update(received[0].guidance).digest('hex'),saved.evidence.guidanceSha256);
    // Test-only: invalidate the task version at reservation commit, before the worker reads memory.
    const c=await setup();
    await pool.query(`CREATE FUNCTION test_invalidate_reserved_memory() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN UPDATE tasks SET version=version+1 WHERE id=NEW.task_id; RETURN NEW; END $$`);
    try{
      await pool.query(`CREATE CONSTRAINT TRIGGER test_stale_memory AFTER UPDATE ON pilot_jobs
        DEFERRABLE INITIALLY DEFERRED FOR EACH ROW WHEN (NEW.reason='reserved_inference')
        EXECUTE FUNCTION test_invalidate_reserved_memory()`);
      assert.equal(await runNextPilot(founder),'blocked');
      assert.equal(received.length,1,'nenhuma nova chamada HTTP após perda do mandato');
      const {rows}=await pool.query('SELECT state,reason,calls,result FROM pilot_jobs WHERE id=$1',[c.scope.mandateId]);
      assert.deepEqual(rows,[{state:'blocked',reason:'memory_denied',calls:1,result:null}]);
    }finally{
      await pool.query('DROP TRIGGER IF EXISTS test_stale_memory ON pilot_jobs');
      await pool.query('DROP FUNCTION test_invalidate_reserved_memory()');
    }
  }finally{server.closeAllConnections();server.close();await pool.end();}
});
