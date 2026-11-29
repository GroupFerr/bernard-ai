import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {pool} from '../lib/database.ts';
import {enqueuePilot,runNextPilot,cancelPilot} from '../lib/pilot.ts';
import {pilotContext,requestModelProposal} from '../lib/pilot-context.ts';

test('proveniência e gateway fechado sem modelo local, saída limitada a uma proposta',async()=>{
  assert.throws(()=>pilotContext('REV-01','offer.inspect.v1'));
  assert.throws(()=>pilotContext('COM-01','arbitrary'));
  assert.match(pilotContext('COM-01','offer.inspect.v1').excerptSha256,/^[a-f0-9]{64}$/);
  await assert.rejects(requestModelProposal(undefined,'teste','contexto'),/UNAVAILABLE/);
  const invalid={localModelId:'fixture',propose:async()=>({proposal:'teste',execute:'sim'})};
  await assert.rejects(requestModelProposal(invalid,'teste','contexto'),/INVALID_MODEL_OUTPUT/);
});

test('mandato e fila PostgreSQL, repetição, concorrência, revogação e ausência de aceite automático',async()=>{
  assert.match(process.env.PGDATABASE||'',/^bai_test_[0-9]+$/);
  try{
    const actors=(await pool.query("SELECT id,login,role FROM accounts")).rows;
    const founder=actors.find(a=>a.role==='fundador'),analyst=actors.find(a=>a.role==='analista');
    await assert.rejects(enqueuePilot(analyst,randomUUID()));
    await assert.rejects(runNextPilot({...analyst,role:'fundador'}));
    const key=randomUUID();
    const id=await enqueuePilot(founder,key);
    assert.equal(await enqueuePilot(founder,key),id);
    const runs=await Promise.all([runNextPilot(founder),runNextPilot(founder)]);
    assert.equal(runs.filter(x=>x==='review').length,1);
    assert.equal(await runNextPilot(founder),'empty');
    assert.equal(await enqueuePilot(founder,key),id);
    const job=(await pool.query('SELECT j.*,t.state AS task_state FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id WHERE j.id=$1',[id])).rows[0];
    assert.equal(job.calls,1);assert.equal(job.state,'review');assert.equal(job.result.taskId,job.task_id);
    assert.equal(job.result.executor,'COM-01');assert.equal(job.task_state,'registrada');
    assert.equal((await pool.query('SELECT action FROM audit_events WHERE task_id=$1',[job.task_id])).rows.length,1);
    const cancelled=await enqueuePilot(founder,randomUUID());
    await assert.rejects(cancelPilot(analyst,cancelled));
    assert.ok(await cancelPilot(founder,cancelled));assert.equal(await runNextPilot(founder),'empty');
    const stale=await enqueuePilot(founder,randomUUID());
    await pool.query("UPDATE pilot_jobs SET expires_at=now()-interval '1 second' WHERE id=$1",[stale]);
    assert.equal(await runNextPilot(founder),'blocked');
    assert.equal((await pool.query('SELECT calls FROM pilot_jobs WHERE id=$1',[stale])).rows[0].calls,0);
  }finally{await pool.end();}
});
