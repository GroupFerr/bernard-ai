import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {localProvider} from '../lib/local-provider.ts';
import {sharedEvaluation} from '../lib/shared-evaluation.ts';

test('provedor compartilhado: contextos, mandatos e orçamento independentes',async()=>{
  const real=process.env.BAI_SHARED_EVALUATION==='1';
  const model='qwen3:4b';
  const transport=real?localProvider(Number(process.env.BAI_LOCAL_MODEL_PORT),model):{propose:async()=>({proposal:'Verificação sintética.'})};
  const inputs=[],events=[];
  const bind=sharedEvaluation({localModelId:model,propose:(input,signal)=>{
    inputs.push(input);return transport.propose(input,signal);
  }},event=>events.push(event));
  const expiresAt=Date.now()+180000;
  const make=(agentId,capability)=>({agentId,capabilities:[capability],taskId:randomUUID(),maxCalls:1,expiresAt});
  const a=make('COM-01','offer.inspect.v1'),b=make('REV-01','review.inspect.synthetic');
  const ask=JSON.stringify({source:'COM-01.md',capability:a.capabilities[0]});
  const review=JSON.stringify({source:'REV-01.md',capability:b.capabilities[0]});
  const lia=bind('lia',a),nilo=bind('nilo',b);
  const denied=async(fn)=>{const n=inputs.length;await assert.rejects(fn);assert.equal(inputs.length,n);};
  await denied(()=>lia(review));await denied(()=>nilo(ask));
  await denied(()=>lia(JSON.stringify({...JSON.parse(ask),agentId:b.agentId})));
  await denied(()=>lia(JSON.stringify({...JSON.parse(ask),source:'REV-01.md'})));
  await denied(()=>bind('expired',{...a,taskId:randomUUID(),expiresAt:Date.now()-1000})(ask));
  await denied(()=>bind('empty',{...b,taskId:randomUUID(),capabilities:[]})(review));
  assert.throws(()=>bind('lia',{...b,taskId:a.taskId}));
  assert.throws(()=>bind('broader',{...b,capabilities:a.capabilities}));
  assert.equal(inputs.length,0);
  for(const [run,action,mandate,id] of [[lia,ask,a,'lia'],[nilo,review,b,'nilo']]){
    const result=await run(action);
    assert.equal(result.requiresHumanReview,true);assert.equal(result.model,model);
    const e=events.at(-1);
    assert.equal(e.agentId,mandate.agentId);assert.equal(e.taskId,mandate.taskId);
    assert.equal(e.mandateId,id);assert.equal(e.state,'completed');assert.equal(e.remaining,0);
    assert.equal(e.sourceHash,createHash('sha256').update(inputs.at(-1).context).digest('hex'));
    await denied(()=>bind(id,mandate)(action));
    if(real)console.log(JSON.stringify({...e,proposalHash:createHash('sha256').update(result.proposal).digest('hex')}));
  }
  assert.equal(inputs.length,2);assert.equal(events.filter(e=>e.state==='dispatched').length,2);
  assert.match(inputs[0].context,/elegibilidade/);assert.doesNotMatch(inputs[0].context,/reconstruir a decisão/);
  assert.match(inputs[1].context,/reconstruir a decisão/);assert.doesNotMatch(inputs[1].context,/elegibilidade/);
});
