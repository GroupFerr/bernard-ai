'use server';
import {revalidatePath} from 'next/cache';
import {redirect} from 'next/navigation';
import {prepareCommercialBrief} from '../lib/commercial-brief';
import {current} from '../lib/session';
import {transaction} from '../lib/database';
import {InputError,field,registerOfferInTransaction} from '../lib/workflow';

function input(form:FormData,key:string,max:number){
  const value=String(form.get(key)??'').trim();
  if(value.length>max)throw new InputError('Campo muito longo: '+key);
  return value;
}
function httpUrl(value:string){
  if(!value)return '';
  try {
    const url=new URL(value);
    if(['http:','https:'].includes(url.protocol)&&!url.username&&!url.password)return value;
  } catch {}
  throw new InputError('Use uma URL HTTP ou HTTPS sem credenciais.');
}
function cents(value:string){
  if(!value)return null;
  if(!/^\d{1,9}([,.]\d{1,2})?$/.test(value))throw new InputError('Informe valores em reais, sem separador de milhar.');
  const [whole,fraction='']=value.replace(',','.').split('.');
  return Number(whole)*100+Number(fraction.padEnd(2,'0'));
}
export async function productRequest(form:FormData){
  const actor=await current();
  if(actor?.role!=='fundador')redirect('/?area=produtos&erro=Cadastro%20reservado%20ao%20fundador');
  let destination='';
  try {
    const source=httpUrl(input(form,'url',500));
    const title=input(form,'title',160)||(source&&new URL(source).hostname);
    if(!title)throw new InputError('Informe o nome do produto ou sua URL.');
    const mode=input(form,'mode',12);
    if(!['vendedor','afiliado'].includes(mode))throw new InputError('Modalidade inválida.');
    const supplier=input(form,'supplier',160),category=input(form,'category',120),description=input(form,'description',2000);
    const image=httpUrl(input(form,'image',500)),cost=cents(input(form,'cost',20)),price=cents(input(form,'price',20));
    const values=[mode,input(form,'store',36)||null,supplier,source,category,description,image,cost,price,input(form,'notes',2000)];
    const id=await transaction(async db=>{
      const task=await registerOfferInTransaction(db,actor,title,source||'Seleção manual do fundador',input(form,'requestId',36));
      const inserted=await db.query(`INSERT INTO commercial_products(task_id,mode,store_id,supplier,source_url,category,description,image_url,cost_cents,price_cents,notes)
        VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) ON CONFLICT DO NOTHING RETURNING task_id`,[task,...values]);
      if(!inserted.rowCount){
        const same=await db.query(`SELECT 1 FROM commercial_products WHERE task_id=$1 AND mode=$2 AND store_id IS NOT DISTINCT FROM $3
          AND supplier=$4 AND source_url=$5 AND category=$6 AND description=$7 AND image_url=$8 AND cost_cents IS NOT DISTINCT FROM $9
          AND price_cents IS NOT DISTINCT FROM $10 AND notes=$11`,[task,...values]);
        if(!same.rowCount)throw new InputError('Solicitação já registrada com dados diferentes.');
      }
      if(inserted.rowCount){
        const brief=prepareCommercialBrief({title,mode,supplier,source,category,description,image,cost,price});
        await db.query("INSERT INTO audit_events(task_id,actor,action,evidence,to_state) VALUES($1,$2,'preparar_produto',$3,'registrada')",
          [task,actor.id,JSON.stringify(brief)]);
      }
      return task;
    });
    destination='/?area=ofertas&id='+id;
  }catch(e){destination='/?area=produtos&erro='+encodeURIComponent(e instanceof InputError?e.message:'Falha ao registrar o produto.');}
  revalidatePath('/');
  redirect(destination);
}
export async function registerStore(form:FormData){
  const actor=await current();
  if(actor?.role!=='fundador')redirect('/?area=lojas&erro=Acesso%20restrito');
  let error='';
  try{
    const name=field(input(form,'name',100),100);
    await transaction(db=>db.query('INSERT INTO commercial_stores(name,owner_id) VALUES($1,$2) ON CONFLICT DO NOTHING',[name,actor.id]));
  }catch{error='&erro=Confira%20o%20nome%20da%20loja';}
  revalidatePath('/');
  redirect('/?area=lojas'+error);
}
