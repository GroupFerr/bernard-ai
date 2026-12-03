import test from 'node:test';
import assert from 'node:assert/strict';
import {pool} from '../lib/database.ts';
import {evaluateEmployee} from '../lib/workforce-enablement.ts';
import {workforceCases} from '../lib/workforce-cases.ts';
import {sharedEvaluation} from '../lib/shared-evaluation.ts';

test('habilitação sintética com Rex, orçamento PostgreSQL e revisão separada',async()=>{
  assert.match(process.env.PGDATABASE||'',/^bai_test_\d+$/);
  try{
    const {rows:[parent]}=await pool.query("SELECT * FROM pilot_jobs WHERE agent_id='Rex' AND state='review'");
    const {rows:[actor]}=await pool.query("SELECT id,role FROM accounts WHERE id=$1",[parent.issuer]);
    const failures=[];
    for(const [id,item] of workforceCases){
      if(id==='SEC-01')continue; // Caso já validado na V8.16.
      let calls=0;
      const bound=sharedEvaluation({localModelId:'instrumentado',async propose(){calls++;}},()=>{})('teste-'+id,
        {agentId:id,taskId:id,capabilities:[item.capability],expiresAt:Date.now()+10000,maxCalls:1});
      await assert.rejects(bound(JSON.stringify({source:'REV-01.md',capability:item.capability})),/SCOPE_DENIED/);
      assert.equal(calls,0);
      await assert.rejects(evaluateEmployee({...actor,role:'analista'},parent.id,id,'deliver'),/DENIED/);
      await assert.rejects(evaluateEmployee(actor,parent.id,id,'review'),/REVIEW_INPUT_DENIED/);
      try{
        if(id==='BE-01'){
          await assert.rejects(evaluateEmployee(actor,parent.id,id,'deliver'),/COORDINATION_REQUIRED/);
          const ada=await evaluateEmployee(actor,parent.id,id,'coordinate');
          assert.equal(ada.agentId,'ARC-01');assert.equal(ada.output,'Usar a mesma chave para as duas tentativas');
          console.log(JSON.stringify({coordination:ada}));
        }
        const delivery=await evaluateEmployee(actor,parent.id,id,'deliver');
        assert.equal(delivery.numeric,item.expected);
        if(id==='BE-01'){
          const effects=await pool.query("SELECT count(*)::int AS n FROM audit_events WHERE task_id=$1 AND action='v817.BE-01.effect'",[parent.task_id]);
          assert.equal(effects.rows[0].n,1);
        }
        await assert.rejects(evaluateEmployee(actor,parent.id,id,'deliver'),/BUDGET_EXHAUSTED/);
        const review=await evaluateEmployee(actor,parent.id,id,'review');
        assert.equal(review.agentId,'REV-01');assert.equal(review.output,'CONFORME');
        console.log(JSON.stringify({delivery,review,foreignCalls:calls}));
      }catch(error){failures.push([id,error.message]);}
    }
    assert.deepEqual(failures,[]);
  }finally{await pool.end();}
});
