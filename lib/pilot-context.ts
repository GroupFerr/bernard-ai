import {createHash} from 'node:crypto';

// Extrato autorizado da ficha COM-01. O worker não recebe caminho de arquivo.
const excerpt='Trabalha por evidência. Comunica primeiro o resultado de comparar elegibilidade, janela de atribuição e reversões, depois a incerteza e a decisão necessária.';
export function pilotContext(agentId:string,capability:string) {
  if(agentId==='Rex' && capability==='offer.inspect.v1'){
    const text='Roteamento por risco e competência, com orçamento, limites, checkpoints e revisão independente.';
    return {source:'REX_TASK_ROUTER_SPEC.md',section:'Vigência · artigo 6',excerpt:text,excerptSha256:createHash('sha256').update(text).digest('hex')};
  }
  if(agentId!=='COM-01'||capability!=='offer.inspect.v1')throw new Error('CONTEXT_DENIED');
  return {source:'COM-01.md',section:'Conduta e comunicação',excerpt,
    excerptSha256:createHash('sha256').update(excerpt).digest('hex')};
}

export interface CognitiveProvider {
  readonly localModelId:string;
  propose(input:Readonly<{title:string;context:string}>,signal:AbortSignal):Promise<unknown>;
}

// Saída de modelo é dado de proposta, nunca uma concessão nem uma chamada de ferramenta.
export async function requestModelProposal(provider:CognitiveProvider|undefined,title:string,context:string) {
  if(!provider)throw new Error('LOCAL_MODEL_UNAVAILABLE');
  if(!provider.localModelId.trim()||title.length>160||context.length>2000)throw new Error('MODEL_INPUT_DENIED');
  const controller=new AbortController();
  let timer:ReturnType<typeof setTimeout>|undefined;
  const timeout=new Promise<never>((_,reject)=>{
    timer=setTimeout(()=>{controller.abort();reject(new Error('MODEL_TIMEOUT'));},90_000);
  });
  let output:unknown;
  try{output=await Promise.race([provider.propose({title,context},controller.signal),timeout]);}
  finally{clearTimeout(timer);}
  if(typeof output!=='object'||output===null||Object.keys(output).length!==1||
     !('proposal' in output)||typeof output.proposal!=='string'||!output.proposal.trim()||
     output.proposal.length>1000)throw new Error('INVALID_MODEL_OUTPUT');
  return {proposal:output.proposal,model:provider.localModelId,requiresHumanReview:true};
}
