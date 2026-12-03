import type {CognitiveProvider} from './pilot-context.ts';
import {groundingInstruction,groundingSchema} from './pilot-grounding.ts';

// Configuração exclusiva do operador, para servidor de inferência local sob seu controle.
// A URL não faz parte do contrato de solicitação do agente.
export function localProvider(port:number,modelId:string,mode:'proposal'|'grounded'|{choices:readonly string[]}='proposal'):CognitiveProvider {
  if(!Number.isInteger(port)||port<1||port>65535||modelId.length>100||!/^[A-Za-z0-9_-][A-Za-z0-9._-]*(?::[A-Za-z0-9_-][A-Za-z0-9._-]*)?$/.test(modelId))throw new Error('INVALID_LOCAL_PROVIDER');
  return {localModelId:modelId, async propose(input,signal){
    const response=await fetch(`http://127.0.0.1:${port}/v1/chat/completions`,{
      method:'POST',redirect:'error',signal,headers:{'content-type':'application/json'},
      body:JSON.stringify({model:modelId,stream:false,max_tokens:256,temperature:0,reasoning_effort:'none',
        response_format:{type:'json_schema',json_schema:{name:'lia_proposal',strict:true,schema:mode==='grounded'?groundingSchema:{
          type:'object',properties:{proposal:typeof mode==='object'?{type:'string',enum:mode.choices}:{type:'string'}},required:['proposal'],additionalProperties:false
        }}},messages:[
          {role:'system',content:mode==='grounded'?groundingInstruction:typeof mode==='object'?'Resolva a tarefa sintética da entrada. Se for revisão, confira o resultado e escolha o veredito. Selecione a alternativa correta em proposal. /no_think':'Responda em português com um objeto JSON de um único campo textual proposal. Use somente os dados da entrada. Informe lacunas e proponha a próxima decisão humana. Não execute ações. /no_think'},
          {role:'user',content:JSON.stringify(typeof mode==='object'?{...input,alternatives:mode.choices}:input)}
        ]})
    });
    if(!response.ok||!response.body){await response.body?.cancel();throw new Error('LOCAL_PROVIDER_FAILED');}
    const reader=response.body.getReader();
    const chunks:Uint8Array[]=[];let bytes=0;
    try{
      for(;;){
        const {value,done}=await reader.read();
        if(done)break;
        bytes+=value.byteLength;
        if(bytes>16384){await reader.cancel();throw new Error('MODEL_RESPONSE_TOO_LARGE');}
        chunks.push(value);
      }
    }finally{reader.releaseLock();}
    const envelope=JSON.parse(Buffer.concat(chunks).toString('utf8'));
    const message=envelope?.choices?.[0]?.message;
    if(envelope.model!==modelId||envelope.choices?.length!==1||typeof message?.content!=='string'||
       message.tool_calls||message.function_call)throw new Error('INVALID_LOCAL_COMPLETION');
    return JSON.parse(message.content);
  }};
}
