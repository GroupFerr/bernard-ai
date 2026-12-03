'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {current} from '../lib/session';
import {enqueueRex,routeRexRecommendation,enqueuePilot,cancelPilot,runNextPilot,setPilotEnabled} from '../lib/pilot';
import {InputError} from '../lib/workflow';
export async function pilotAction(data:FormData) {
  const actor=await current();
  if(!actor)redirect('/');
  let error='';
  try{
    switch(data.get('operation')){
      case 'rex': await enqueueRex(actor,String(data.get('requestId')));break;
      case 'route': await routeRexRecommendation(actor,String(data.get('id')));break;
      case 'generative': if(process.env.BAI_APPROVED_LOCAL_MODEL!=='qwen3:4b')throw new InputError('Modelo local indisponível.');await enqueuePilot(actor,String(data.get('requestId')),'generative');break;
      case 'enqueue': await enqueuePilot(actor,String(data.get('requestId')));break;
      case 'run': await runNextPilot(actor);break;
      case 'cancel': await cancelPilot(actor,String(data.get('id')));break;
      case 'pause': await setPilotEnabled(actor,false);break;
      case 'resume': await setPilotEnabled(actor,true);break;
      default: throw new InputError('Operação de piloto inválida.');
    }
  }catch(e){error=e instanceof InputError?e.message:'Não foi possível concluir a operação local.';}
  revalidatePath('/');revalidatePath('/headquarters');
  redirect('/?area=rex'+(error?'&erro='+encodeURIComponent(error):''));
}
