import assert from 'node:assert/strict';
import test from 'node:test';
import {createToolBoundary} from '../lib/tool-authorization.ts';

const request = {agentId:'synthetic-agent', taskId:'task-1', toolId:'read', argumentsJson:'{"id":1}'};

test('autorização ausente: execução rejeitada e zero chamadas à ferramenta', () => {
  let calls = 0;
  const boundary = createToolBoundary(() => { calls++; });
  assert.throws(() => boundary.execute(request), {message:'TOOL_ACCESS_DENIED'});
  assert.equal(calls, 0);
});

test('vínculo de escopo, validade, origem e consumo único', t => {
  t.mock.timers.enable({apis:['Date'], now:1000});
  const calls = [];
  const boundary = createToolBoundary(value => calls.push(value));
  const token = boundary.issue(request, 3000);
  const expired = boundary.issue(request, 2000);
  t.mock.timers.tick(1000);
  const deny = (value, key) => assert.throws(() => boundary.execute(value,key), {message:'TOOL_ACCESS_DENIED'});
  deny(request, expired);
  deny(request, {});
  deny(request, createToolBoundary(() => {}).issue(request,3000));
  for (const [field,value] of Object.entries({agentId:'other',taskId:'other',toolId:'write',argumentsJson:'{"id":2}'})) {
    deny({...request,[field]:value},token);
  }
  assert.equal(calls.length,0);
  boundary.execute(request,token);
  deny(request,token);
  assert.deepEqual(calls,[request]);
});
