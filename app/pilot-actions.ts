'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {current} from '../lib/session';
import {enqueuePilot,cancelPilot,runNextPilot} from '../lib/pilot';
import {InputError} from '../lib/workflow';
export async function pilotAction(data:FormData) {
  const actor=await current();
  if(!actor)redirect('/');
  let error='';
  try{
    switch(data.get('operation')){
      case 'enqueue': await enqueuePilot(actor,String(data.get('requestId')));break;
      case 'run': await runNextPilot(actor);break;
      case 'cancel': await cancelPilot(actor,String(data.get('id')));break;
      default: throw new InputError('Operação de piloto inválida.');
    }
  }catch(e){error=e instanceof InputError?e.message:'Não foi possível concluir a operação local.';}
  revalidatePath('/');revalidatePath('/headquarters');
  redirect('/?area=rex'+(error?'&erro='+encodeURIComponent(error):''));
}
