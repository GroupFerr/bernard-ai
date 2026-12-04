'use server';
import {redirect} from 'next/navigation';
import {revalidatePath} from 'next/cache';
import {current} from '../lib/session';
import {transaction} from '../lib/database';
import {InputError,registerOfferInTransaction} from '../lib/workflow';
import {fields,measures,modes} from '../lib/intelligence';
import {prepareCommercialBrief} from '../lib/commercial-brief';
function value(f:FormData,k:string,max=500,required=true){
 const v=String(f.get(k)??'').trim();
 if((required&&!v)||v.length>max)throw new InputError('Confira o campo '+k);
 return v;
}
function source(f:FormData){
 const v=value(f,'Fonte'); let u:URL;
 try{u=new URL(v);}catch{throw new InputError('URL de fonte inválida.');}
 if(u.protocol!=='https:'||u.username||u.password)throw new InputError('Informe uma fonte HTTPS pública sem credenciais.');
 return v;
}
function decimal(v:string,integer=false){
 if(!v)return null;
 if(!(integer?/^\d{1,10}$/:/^\d{1,10}([,.]\d{1,2})?$/).test(v))throw new InputError('Valor numérico inválido.');
 return Number(v.replace(',','.'));
}
export async function intelligenceAction(f:FormData){
 const actor=await current(),op=String(f.get('op'));
 const area=['project','observation'].includes(op)?'ads':'intel';
 let target='/?area='+area;
 try{
 if(actor?.role!=='fundador')throw new InputError('Operação reservada à Presidência.');
 await transaction(async db=>{
 if(op==='generate'){
 await db.query('SELECT pg_advisory_xact_lock(440010)');
 const candidates=await db.query(`SELECT o.title,o.created_at,p.* FROM commercial_products p JOIN tasks t ON t.id=p.task_id JOIN offers o ON o.id=t.offer_id
 WHERE p.source_url ~* '^https://([a-z0-9-]+\\.)*(mercadolivre\\.com\\.br|mercadolivre\\.com)/' AND NOT EXISTS(SELECT FROM weekly_opportunities w WHERE w.task_id=p.task_id)
 ORDER BY o.created_at DESC,p.task_id`);
 let added=0;
 for(const p of candidates.rows){
 const facts=Object.fromEntries(fields.map(k=>[k,'']));
 Object.assign(facts,{Vendedor:p.supplier,Categoria:p.category,Descrição:p.description,'Preço em reais':p.price_cents===null?'':(Number(p.price_cents)/100).toFixed(2),'Custos em reais':p.cost_cents===null?'':(Number(p.cost_cents)/100).toFixed(2),Riscos:'Fonte do catálogo sujeita a reconferência de preço e condições.',Estratégia:'Validar condições comerciais e demanda antes da divulgação.'});
 const inserted=await db.query(`WITH w AS (SELECT date_trunc('week',now() AT TIME ZONE 'America/Sao_Paulo')::date AS start)
 INSERT INTO weekly_opportunities(week,slot,title,source,observed,mode,facts,actor)
 SELECT start,s,$1,$2,($3::timestamptz AT TIME ZONE 'America/Sao_Paulo')::date,$4,$5,$6 FROM w CROSS JOIN generate_series(1,10) s
 WHERE NOT EXISTS(SELECT FROM weekly_opportunities o WHERE o.week=start AND o.slot=s) ORDER BY s LIMIT 1 ON CONFLICT DO NOTHING`,[p.title,p.source_url,p.created_at,p.mode==='afiliado'?'Afiliado':'Venda própria',facts,actor.id]);
 added+=inserted.rowCount??0;if(added===10)break;
 }
 if(!added)throw new InputError('Nenhuma oportunidade adicional com fonte Mercado Livre no catálogo para esta edição.');
 }else if(op==='opportunity'){
 const facts=Object.fromEntries(fields.map(k=>[k,value(f,k,500,false)]));
 decimal(facts['Preço em reais']);decimal(facts['Custos em reais']);
 const mode=value(f,'Modalidade');if(!modes.includes(mode))throw new InputError('Modalidade inválida.');
 await db.query("SELECT pg_advisory_xact_lock(440010)");
 const result=await db.query(`WITH w AS (SELECT date_trunc('week',now() AT TIME ZONE 'America/Sao_Paulo')::date AS start)
 INSERT INTO weekly_opportunities(week,slot,title,source,observed,mode,facts,actor) SELECT w.start,s,$1,$2,$3,$4,$5,$6 FROM w CROSS JOIN generate_series(1,10) s
 WHERE $3::date<=(now() AT TIME ZONE 'America/Sao_Paulo')::date AND NOT EXISTS(SELECT FROM weekly_opportunities o WHERE o.week=w.start AND o.slot=s) ORDER BY s LIMIT 1 RETURNING id`,
 [value(f,'Produto',160),source(f),value(f,'Data da fonte'),mode,facts,actor.id]);
 if(!result.rowCount)throw new InputError('Confira a data da fonte e o limite de dez oportunidades por semana.');
 const photo=f.get('photo');
 if(photo instanceof File&&photo.size){
 if(photo.size>750000||f.get('rights')!=='on')throw new InputError('Confirme o direito de uso e envie JPEG de até 750 KB.');
 const bytes=Buffer.from(await photo.arrayBuffer());
 if(bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.at(-2)!==255||bytes.at(-1)!==217)throw new InputError('Arquivo JPEG inválido.');
 await db.query('INSERT INTO opportunity_photos VALUES($1,$2)',[result.rows[0].id,bytes]);
 }
 }else if(op==='select'){
 const ids=[...new Set(f.getAll('id').map(String))].sort();if(!ids.length||ids.length>10)throw new InputError('Selecione de uma a dez oportunidades.');
 for(const id of ids){
 const {rows:[o]}=await db.query('SELECT * FROM weekly_opportunities WHERE id=$1 FOR UPDATE',[id]);
 if(!o)throw new InputError('Oportunidade inexistente.');if(o.task_id)continue;
 const task=await registerOfferInTransaction(db,actor,o.title,o.source,id);
 const facts=o.facts, mode=o.mode==='Afiliado'?'afiliado':'vendedor';
 const cost=decimal(facts['Custos em reais']),price=decimal(facts['Preço em reais']);
 const cents=(n:number|null)=>n===null?null:Math.round(n*100);
 const brief={title:o.title,mode,supplier:facts.Vendedor,source:o.source,category:facts.Categoria,description:facts.Descrição,image:'',cost:cents(cost),price:cents(price)};
 await db.query('INSERT INTO commercial_products(task_id,mode,supplier,source_url,category,description,image_url,cost_cents,price_cents,notes) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)',[task,mode,brief.supplier,o.source,brief.category,brief.description,'',brief.cost,brief.price,o.mode]);
 const team=prepareCommercialBrief(brief);
 const photo=(await db.query('SELECT 1 FROM opportunity_photos WHERE opportunity=$1',[id])).rowCount;
 team.push({owner:'UX-01',work:'Apresentação de produto',draft:photo?'Eva: compor a ficha com a fotografia original anexada.':'Eva: aguardar fotografia original autorizada.'},
 {owner:'MOT-01',work:'Movimento',draft:'Teo: avaliar peça em movimento apenas quando houver material autorizado e canal definido.'},
 {owner:'REV-01',work:'Revisão',draft:'Nilo: confrontar atributos, imagem e alegações com a fonte antes do aceite humano.'});
 if(photo)facts['Imagem original autorizada']='/material/'+id;
 const material=[o.title,o.mode,o.source,...fields.map(k=>k+': '+(facts[k]||'A confirmar na fonte')),...team.map(x=>x.owner+' · '+x.draft)].join('\n');
 await db.query("INSERT INTO commercial_editions VALUES($1,1,'Rascunho',$2,$3,DEFAULT)",[id,material,actor.id]);
 await db.query('UPDATE weekly_opportunities SET task_id=$2 WHERE id=$1',[id,task]);
 await db.query("INSERT INTO audit_events(task_id,actor,action,evidence,to_state) VALUES($1,$2,'preparar_produto',$3,'registrada')",[task,actor.id,JSON.stringify(team)]);
 }
 }else if(op==='edition'){
 const id=value(f,'id');await db.query('SELECT id FROM weekly_opportunities WHERE id=$1 FOR UPDATE',[id]);
 const {rows:[last]}=await db.query('SELECT * FROM commercial_editions WHERE opportunity=$1 ORDER BY version DESC LIMIT 1',[id]);
 if(!last||String(last.version)!==value(f,'version'))throw new InputError('A versão mudou. Reabra a ficha.');
 const state=value(f,'state'), material=value(f,'material',24000);
 if(!['Rascunho','Ajustes solicitados','Aprovada internamente'].includes(state))throw new InputError('Estado inválido.');
 if(state==='Aprovada internamente'&&(last.state!=='Rascunho'||material!==last.material.trim()))throw new InputError('Salve o texto como rascunho antes de aprovar a versão.');
 await db.query('INSERT INTO commercial_editions VALUES($1,$2,$3,$4,$5,DEFAULT)',[id,last.version+1,state,material,actor.id]);
 }else if(op==='project'){
 await db.query('INSERT INTO ads_projects(name) VALUES($1)',[value(f,'Projeto',100)]);
 }else if(op==='observation'){
 const metrics=Object.fromEntries(measures.map((k,i)=>[k,decimal(value(f,k,20,false),i>0&&i<5)]));
 if(Object.values(metrics).every(v=>v===null))throw new InputError('Informe ao menos uma métrica observada.');
 const project=value(f,'project');
 await db.query('INSERT INTO ads_observations(project,day,account,campaign,adset,ad,source,metrics,actor) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9)',[project,...['Dia','Conta','Campanha','Conjunto','Anúncio'].map(k=>value(f,k,120)),source(f),metrics,actor.id]);
 target+='&project='+encodeURIComponent(project);
 }else throw new InputError('Operação desconhecida.');
 });
 }catch(e){target+='&erro='+encodeURIComponent(e instanceof InputError?e.message:'Registro recusado. Confira os dados, a data e possíveis duplicidades.');}
 revalidatePath('/');redirect(target);
}
