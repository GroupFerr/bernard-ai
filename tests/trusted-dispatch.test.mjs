import assert from 'node:assert/strict';
import test from 'node:test';
import {createTrustedDispatch,pilotCapability} from '../lib/trusted-dispatch.ts';
test('o agente pode pedir uma leitura, sem escolher autoridade, alvo, concessão ou orçamento',()=>{
  const calls=[];
  const bind=createTrustedDispatch(request=>calls.push(request));
  const mandate={taskId:'trusted-task',agentId:'COM-01',maxCalls:1,capabilities:[pilotCapability],expiresAt:Date.now()+60000};
  const action={capability:pilotCapability,arguments:{}};
  const ask=bind('trusted-mandate',mandate);
  for(const key of ['agentId','taskId','mandateId','authorize','maxCalls','token']){
    assert.throws(()=>ask(JSON.stringify({...action,[key]:'other'})));
  }
  for(const invalid of [{...action,arguments:{id:'other'}},{...action,capability:'write'}]){
    assert.throws(()=>ask(JSON.stringify(invalid)));
  }
  assert.equal(ask.authorize,undefined);
  assert.throws(()=>bind('other',{...mandate,taskId:'other',capabilities:[]})(JSON.stringify(action)));
  assert.equal(calls.length,0);
  ask(JSON.stringify(action));
  assert.throws(()=>bind('trusted-mandate',mandate)(JSON.stringify(action)),/BUDGET_EXHAUSTED/);
  assert.deepEqual(calls,[{agentId:'COM-01',taskId:'trusted-task',toolId:'read-authorized-offer',argumentsJson:'{}'}]);
});
