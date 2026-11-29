import assert from 'node:assert/strict';
import test from 'node:test';
import {createMandateController} from '../lib/mandate-controller.ts';

test('nova solicitação da mesma tarefa preserva mandato, saldo zero e uma única chamada',()=>{
  let calls=0;
  const resolve=createMandateController([{id:'lookup',toolId:'read'}],()=>++calls);
  const mandate={agentId:'agent',taskId:'task',capabilities:['lookup'],maxCalls:1,expiresAt:Date.now()+60000};
  const request={agentId:'agent',taskId:'task',toolId:'read',argumentsJson:'{}'};
  const first=resolve('mandate-1',mandate);
  first.execute(request,first.authorize('lookup',request));
  assert.equal(first.remainingCalls(),0);
  const second=resolve('mandate-1',{...mandate,capabilities:['lookup']});
  assert.equal(second,first);
  assert.throws(()=>second.execute(request,second.authorize('lookup',request)),/BUDGET_EXHAUSTED/);
  assert.throws(()=>resolve('mandate-1',{...mandate,maxCalls:2}),/MANDATE_CONFLICT/);
  assert.throws(()=>resolve('replacement',mandate),/MANDATE_CONFLICT/);
  assert.equal(resolve('mandate-2',{...mandate,taskId:'other'}).remainingCalls(),1);
  assert.equal(second.remainingCalls(),0);
  assert.equal(calls,1);
});
