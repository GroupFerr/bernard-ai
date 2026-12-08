'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {current} from '../lib/session';
import {transaction} from '../lib/database';
import {programs,parseAffiliateReport} from '../lib/affiliate-report';
export async function saveAffiliateLink(form:FormData){
 const actor=await current();
 if(actor?.role!=='fundador')redirect('/?area=afiliados&erro=Acesso%20restrito');
 let error='';
 try{
 const program=String(form.get('program')),product=String(form.get('product')),url=new URL(String(form.get('url')));
 const domains:Record<string,string[]>={'Mercado Livre':['mercadolivre.com.br','mercadolibre.com','meli.la'],'Hotmart':['hotmart.com'],'TikTok Shop':['tiktok.com'],'Shopee':['shopee.com.br','shope.ee'],'Amazon':['amazon.com.br','amzn.to']};
 if(!programs.some(p=>p===program)||url.protocol!=='https:'||url.port||url.password||url.username||url.href.length>1500||!domains[program].some(d=>url.hostname===d||url.hostname.endsWith('.'+d)))throw Error();
 const result=await transaction(db=>db.query(`INSERT INTO affiliate_destinations(product,program,referral_url,recorded_by)
 SELECT task_id,$2,$3,$4 FROM commercial_products WHERE task_id=$1 AND mode='afiliado'
 ON CONFLICT(product) DO UPDATE SET program=excluded.program,referral_url=excluded.referral_url,recorded_by=excluded.recorded_by,recorded_at=now()`,[product,program,url.href,actor.id]));
 if(!result.rowCount)throw Error();
 }catch{error='&erro='+encodeURIComponent('Confira o produto e use um link HTTPS oficial do programa selecionado.');}
 revalidatePath('/');redirect('/?area=afiliados'+error);
}
export async function importAffiliate(form:FormData){
 const actor=await current();
 if(actor?.role!=='fundador')redirect('/?area=afiliados&erro=Importação%20restrita%20à%20Presidência');
 const program=String(form.get('program')),product=String(form.get('product')),file=form.get('report');
 let outcome='';
 try{
 if(!programs.some(p=>p===program)||!(file instanceof File)||file.size>250000||!file.size)throw Error('Escolha o programa, o produto e um CSV de até 250 KB.');
 const rows=parseAffiliateReport(await file.text());
 const added=await transaction(async db=>{
 const p=await db.query("SELECT 1 FROM commercial_products WHERE task_id=$1 AND mode='afiliado'",[product]);
 if(!p.rowCount)throw Error('Escolha um produto cadastrado como afiliado.');
 let inserted=0;
 for(const row of rows.sort((a,b)=>a.reference.localeCompare(b.reference))){
 const values=[program,row.reference,product,row.date,row.gross,row.commission];
 const entry=await db.query('INSERT INTO affiliate_sales(program,reference,product,sold_on,gross_cents,commission_cents,source_name,imported_by) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING',[...values,file.name.slice(0,160),actor.id]);
 if(entry.rowCount)inserted++;
 else if(!(await db.query('SELECT 1 FROM affiliate_sales WHERE program=$1 AND reference=$2 AND product=$3 AND sold_on=$4 AND gross_cents=$5 AND commission_cents=$6',values)).rowCount)throw Error('Uma referência já existe com dados diferentes. Importação cancelada.');
 }
 return inserted;
 });
 outcome='&importados='+added;
 }catch(e){const msg=e instanceof Error&&/^(Escolha|Confira|Valor|Uma referência)/.test(e.message)?e.message:'Confira o produto e o formato do arquivo.';outcome='&erro='+encodeURIComponent(msg);}
 revalidatePath('/');redirect('/?area=afiliados'+outcome);
}
