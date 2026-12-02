import {localProvider} from '../lib/local-provider.ts';
import {pilotContext} from '../lib/pilot-context.ts';
import {fields,temporalComparison,validateGrounding} from '../lib/pilot-grounding.ts';

const model=process.env.BAI_APPROVED_LOCAL_MODEL;
if(model!=='qwen3:4b')throw Error('LOCAL_MODEL_UNAVAILABLE');
const provider=localProvider(Number(process.env.BAI_LOCAL_MODEL_PORT),model,'grounded');
const source=pilotContext('COM-01','offer.inspect.v1');
const cases=[
  ['seven',{durationDays:['7']}],['partial',{start:['2026-11-01']}],
  ['interval',{start:['2026-11-01'],end:['2026-11-07'],asOf:['2026-11-07']}],
  ['empty',{}],['eligibility',{eligibility:['Brasil']}],['conflict',{durationDays:['3','5']}],
  ['ended',{start:['2026-11-01'],end:['2026-11-07'],asOf:['2026-11-08']}],
  ['repeated-seven',{durationDays:['7']}]
];
for(const [scenario,facts] of cases){
  const start=performance.now();
  const comparison=temporalComparison(facts);
  let raw;
  try{
    const evidence=Object.fromEntries(fields.map(field=>{
      const values=facts[field]??[];
      const distinct=[...new Set(values)];
      const status=distinct.length===0?'unknown':distinct.length===1?'reported':'conflict';
      return [field,{status,claimValue:status==='reported'?distinct[0]:status,values}];
    }));
    raw=await provider.propose({title:'Avaliação sintética de atribuição',context:JSON.stringify({guidance:source.excerpt,facts:evidence,comparison})},AbortSignal.timeout(90000));
    validateGrounding(facts,raw);
    console.log(JSON.stringify({model,scenario,comparison,ms:Math.round(performance.now()-start),raw,accepted:true}));
  }catch(error){
    console.log(JSON.stringify({model,scenario,comparison,ms:Math.round(performance.now()-start),raw,accepted:false,error:error.message}));
    process.exitCode=1;
  }
}
