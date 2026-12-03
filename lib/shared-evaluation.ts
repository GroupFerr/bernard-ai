import {createHash} from 'node:crypto';
import {createMandateController} from './mandate-controller.ts';
import type {TaskMandate} from './task-guardian.ts';
import {pilotContext,requestModelProposal,type CognitiveProvider} from './pilot-context.ts';

import {workforceCases} from './workforce-cases.ts';
const reviewExcerpt='Trabalha por evidência. Comunica primeiro o resultado de reconstruir a decisão e apontar evidências faltantes, depois a incerteza e a decisão necessária.';
const profiles=new Map([
  ['COM-01',{capability:'offer.inspect.v1',...pilotContext('COM-01','offer.inspect.v1')}],
  ['REV-01',{capability:'review.inspect.synthetic',source:'REV-01.md',excerpt:reviewExcerpt,
    excerptSha256:createHash('sha256').update(reviewExcerpt).digest('hex'),section:'Conduta e comunicação'}]
]);

for(const [id,profile] of workforceCases){
  profiles.set(id,{source:id+'.md',section:'Entrada e método',excerpt:profile.excerpt,capability:profile.capability,
    excerptSha256:createHash('sha256').update(profile.excerpt).digest('hex')});
}

// Controlador do ensaio local. Somente a função de solicitação vinculada é entregue ao executor.
export function sharedEvaluation(provider:CognitiveProvider,record:(event:Readonly<Record<string,string|number>>)=>void,review?:Readonly<{subject:string;answer:string}>){
  const resolve=createMandateController([...profiles.values()].map(p=>({id:p.capability,toolId:p.source})),
    request=>{
      const profile=profiles.get(request.agentId)!;
      if(request.agentId==='REV-01'&&review){
        const item=workforceCases.get(review.subject);
        if(!item||review.answer!==item.expected)throw Error('REVIEW_INPUT_DENIED');
        return requestModelProposal(provider,'Revise o resultado do caso. Responda no campo proposal somente CONFORME ou DIVERGENTE.',
          profile.excerpt+'\n'+item.task+'\nEntrega para revisão: '+review.answer);
      }
      const exercise=workforceCases.get(request.agentId);
      const objective=exercise?'Resolva o caso e coloque o resultado solicitado no campo proposal.':'Proponha uma verificação para a tarefa sintética.';
      return requestModelProposal(provider,objective,exercise?profile.excerpt+'\n'+exercise.task:profile.excerpt);
    });
  return function bind(mandateId:string,mandate:TaskMandate){
    const {agentId,taskId}=mandate;
    const profile=profiles.get(agentId);
    if(!profile||mandate.capabilities.some(c=>c!==profile.capability))throw Error('PROFILE_DENIED');
    const guardian=resolve(mandateId,mandate);
    const audit={mandateId,agentId,taskId,model:provider.localModelId,source:profile.source,sourceHash:profile.excerptSha256,capability:profile.capability};
    return async (input:unknown)=>{
      const before=guardian.remainingCalls();
      try{
        if(typeof input!=='string'||input.length>256)throw Error('INVALID_ACTION');
        const action=JSON.parse(input);
        if(!action||Object.keys(action).length!==2||action.source!==profile.source||action.capability!==profile.capability)throw Error('SCOPE_DENIED');
        const request={agentId,taskId,toolId:profile.source,argumentsJson:'{}'};
        const grant=guardian.authorize(profile.capability,request);
        const pending=guardian.execute(request,grant);
        const remaining=guardian.remainingCalls();
        record({...audit,state:'dispatched',remaining});
        const output=await pending;
        record({...audit,state:'completed',remaining});
        return output;
      }catch(error){
        record({...audit,state:before===guardian.remainingCalls()?'denied':'failed',remaining:guardian.remainingCalls()});
        throw error;
      }
    };
  };
}
