import test from 'node:test';
import assert from 'node:assert/strict';
import {createTaskGuardian} from '../lib/task-guardian.ts';

const request={agentId:'a',taskId:'t',toolId:'read',argumentsJson:'{}'};
function setup(maxCalls) {
  const calls=[];
  const guardian=createTaskGuardian([{id:'lookup',toolId:'read'},{id:'edit',toolId:'write'}],
    {agentId:'a',taskId:'t',capabilities:['lookup','missing'],maxCalls,expiresAt:Date.now()+60_000},
    value=>calls.push(value));
  return {guardian,calls};
}
test('capacidade ausente, sem permissão ou ferramenta incompatível: zero chamadas',()=>{
  const {guardian,calls}=setup(2);
  for(const [cap,toolId] of [['missing','read'],['edit','write'],['lookup','write']]){
    assert.throws(()=>guardian.authorize(cap,{...request,toolId}),{message:'CAPABILITY_DENIED'});
  }
  assert.throws(()=>guardian.execute(request,{}),{message:'TOOL_ACCESS_DENIED'});
  assert.equal(calls.length,0);
});
test('orçamento zero impede emissão e chamada',()=>{
  const {guardian,calls}=setup(0);
  assert.throws(()=>guardian.authorize('lookup',request),{message:'BUDGET_EXHAUSTED'});
  assert.equal(calls.length,0);
});
test('concessões emitidas antecipadamente respeitam o saldo no momento da execução',()=>{
  const {guardian,calls}=setup(1);
  const first=guardian.authorize('lookup',request);
  const second=guardian.authorize('lookup',request);
  guardian.execute(request,first);
  assert.throws(()=>guardian.execute(request,second),{message:'BUDGET_EXHAUSTED'});
  assert.equal(guardian.remainingCalls(),0);
  assert.deepEqual(calls,[request]);
});
