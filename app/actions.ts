'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {current,authenticate,logout} from '../lib/session';
import {InputError,registerOffer,transition} from '../lib/workflow';
export async function login(form:FormData){
 let ok=false;try{ok=await authenticate(String(form.get('login')||''),String(form.get('password')||''));}catch{redirect('/?erro=Banco%20local%20indisponível');}
 redirect(ok?'/':'/?erro=Acesso%20recusado.%20Confira%20os%20dados%20ou%20aguarde.');
}
export async function exit(){await logout();redirect('/');}
export async function command(form:FormData){
 const actor=await current();if(!actor)redirect('/');
 const get=(k:string)=>String(form.get(k)||'');let id=get('id');let error='';
 try{if(get('action')==='registrar')id=await registerOffer(actor,get('title'),get('source'),get('requestId'));
 else await transition(actor,id,get('action'),Number(get('version')),get('evidence'));
 }catch(e){error=e instanceof InputError?e.message:'Falha ao salvar. Reabra a tarefa antes de repetir.';}
 revalidatePath('/');redirect('/?area=ofertas&id='+encodeURIComponent(id)+(error?'&erro='+encodeURIComponent(error):''));
}
