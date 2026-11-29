import {createHash} from 'node:crypto';
import {localProvider} from '../lib/local-provider.ts';
import {pilotContext,requestModelProposal} from '../lib/pilot-context.ts';

// Execução explícita por operador com modelo e serviço locais previamente verificados.
const model=process.env.BAI_APPROVED_LOCAL_MODEL;
const port=Number(process.env.BAI_LOCAL_MODEL_PORT);
if(!model||!port)throw new Error('LOCAL_MODEL_UNAVAILABLE');
const context=pilotContext('COM-01','offer.inspect.v1');
const start=performance.now();
const output=await requestModelProposal(localProvider(port,model),'Oferta sintética sem evidência de elegibilidade',context.excerpt);
console.log(JSON.stringify({model:output.model,sourceHash:context.excerptSha256,elapsedMs:Math.round(performance.now()-start),
  resultHash:createHash('sha256').update(output.proposal).digest('hex'),requiresHumanReview:true,proposal:output.proposal}));
