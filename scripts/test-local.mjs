import {execFileSync,spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtempSync,mkdirSync,writeFileSync,unlinkSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {randomBytes,randomUUID} from 'node:crypto';
import assert from 'node:assert/strict';
import pg from 'pg';
import {encodePassword} from '../lib/password.ts';
const bin=resolve(process.env.PGBIN||'.local/pg17/pgsql/bin');
const work=resolve('.local/test-runs');mkdirSync(work,{recursive:true});
const root=mkdtempSync(join(work,'run-')),data=join(root,'data'),pwfile=join(root,'init.tmp');
const secret=randomBytes(32).toString('hex');
const env={...process.env,PGPASSWORD:secret,PGHOST:'127.0.0.1',PGPORT:'55439',PGUSER:'bai_test',PGDATABASE:'bai_test_'+Date.now(),NEXT_TELEMETRY_DISABLED:'1'};
const run=(name,args,opts={})=>execFileSync(name,args,{env,stdio:'inherit',windowsHide:true,...opts});
const pgtool=(tool,args)=>run(join(bin,tool+(process.platform==='win32'?'.exe':'')),args);
writeFileSync(pwfile,secret,{flag:'wx',mode:0o600});
try{pgtool('initdb',['-D',data,'-U',env.PGUSER,'--pwfile='+pwfile,'--auth=scram-sha-256','--encoding=UTF8','--locale=C']);}finally{unlinkSync(pwfile);}
pgtool('pg_ctl',['start','-w','-D',data,'-l',join(root,'postgres.log'),'-o','-h 127.0.0.1 -p '+env.PGPORT]);
let server;
try{
 pgtool('createdb',[env.PGDATABASE]);
 run(process.execPath,['scripts/migrate.mjs']);run(process.execPath,['scripts/migrate.mjs']);
 run(process.execPath,['--test','tests/flow.test.mjs']);
 run(process.execPath,['--test','tests/mercado-livre.test.mjs']);
 run(process.execPath,['--test','tests/pilot.test.mjs']);
 run(process.execPath,['--test','tests/operational-memory.test.mjs']);
 if(env.BAI_APPROVED_LOCAL_MODEL==='qwen3:4b')run(process.execPath,['--test','tests/generative-pilot.test.mjs']);
 if(env.BAI_APPROVED_LOCAL_MODEL==='qwen3:4b')run(process.execPath,['--test','tests/rex-core.test.mjs']);
 if(env.BAI_WORKFORCE_EVALUATION==='1' && env.BAI_APPROVED_LOCAL_MODEL==='qwen3:4b')run(process.execPath,['--test','tests/workforce-enablement.test.mjs']);
 const recoveryKey=randomUUID();
 run(process.execPath,['tests/pilot-recovery.mjs','prepare',recoveryKey]);
 pgtool('pg_ctl',['restart','-m','fast','-w','-D',data,'-l',join(root,'postgres.log')]);
 run(process.execPath,['tests/pilot-recovery.mjs','verify',recoveryKey]);
 env.PGDATABASE='bai_browser_'+Date.now();
 pgtool('createdb',[env.PGDATABASE]);run(process.execPath,['scripts/migrate.mjs']);
 const password=randomBytes(20).toString('hex');
 const db=new pg.Client({host:env.PGHOST,port:+env.PGPORT,user:env.PGUSER,password:secret,database:env.PGDATABASE});
 await db.connect();
 try{await db.query("CREATE ROLE bai_app LOGIN PASSWORD "+pg.escapeLiteral(secret));await db.query(await (await import('node:fs/promises')).readFile('db/runtime-grants.sql','utf8'));
 for(const role of ['fundador','analista','revisor']){
   await db.query('INSERT INTO accounts(login,role,password_hash) VALUES($1,$2,$3)',['teste_'+role,role,await encodePassword(password)]);
 }}finally{await db.end();}
 server=spawn(process.execPath,['node_modules/next/dist/bin/next','start','-H','127.0.0.1','-p','3317'],{env:{...env,PGUSER:'bai_app'},stdio:'ignore',windowsHide:true});
 const base='http://127.0.0.1:3317';let html='';
 for(let i=0;i<60;i++){try{html=await(await fetch(base)).text();if(html.includes('Acesso institucional'))break;}catch{}await new Promise(r=>setTimeout(r,250));}
 function actionId(page){const match=page.match(/name="(\$ACTION_ID_[a-f0-9]+)"/);assert.ok(match,'formulário real com ação de servidor');return match[1];}
 const post=(id,fields,cookie='')=>{const form=new FormData();form.set(id,'');for(const [key,val] of Object.entries(fields))form.set(key,val);return fetch(base,{method:'POST',body:form,redirect:'manual',headers:{origin:base,cookie}});};
 const logged=await post(actionId(html),{login:'teste_fundador',password});assert.equal(logged.status,303);
 const cookie=logged.headers.get('set-cookie').split(';')[0];assert.match(cookie,/bai_session=/);
 assert.equal((await fetch(base,{method:'POST',headers:{origin:'http://example.invalid'}})).status,403);
 assert.ok((await(await fetch(base+'/?area=equipe',{headers:{cookie}})).text()).includes('Otávio'));
 const page=await(await fetch(base,{headers:{cookie}})).text();assert.ok(page.includes('Atividade operacional'));
 const out=await post(actionId(page),{},cookie);assert.equal(out.status,303);
 assert.ok((await(await fetch(base,{headers:{cookie}})).text()).includes('Acesso institucional'));
 if(process.env.BAI_PLAYWRIGHT){
  const id=await (await import('../tests/browser.mjs')).browserCheck({base,password,root});
  const check=new pg.Client({host:env.PGHOST,port:+env.PGPORT,user:'bai_app',password:secret,database:env.PGDATABASE});
  await check.connect();
  try{
   const audit=await check.query('SELECT action,role,to_state FROM audit_events JOIN accounts ON accounts.id=actor WHERE task_id=$1 ORDER BY seq',[id]);
   assert.deepEqual(audit.rows.map(row=>row.action),['registrar','analisar','encaminhar','devolver','analisar','encaminhar','revisar','aprovar']);
   assert.deepEqual(audit.rows.map(row=>row.role),['analista','analista','analista','revisor','analista','analista','revisor','fundador']);
   const saved=await check.query('SELECT t.state,t.version FROM tasks t JOIN offers o ON o.id=t.offer_id WHERE t.id=$1',[id]);
   assert.deepEqual(saved.rows,[{state:'aprovada',version:7}]);
   const pilot=await check.query("SELECT j.calls,j.state AS job,t.state AS task,j.result->>'kind' AS kind FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id");
   assert.deepEqual(pilot.rows,[{calls:1,job:'review',task:'aprovada',kind:'deterministic'}]);
   const review=await check.query('SELECT e.action,a.role FROM audit_events e JOIN pilot_jobs j ON j.task_id=e.task_id JOIN accounts a ON a.id=e.actor ORDER BY e.seq');
   assert.deepEqual(review.rows.map(e=>[e.action,e.role]),[['registrar','fundador'],['analisar','fundador'],['encaminhar','fundador'],['revisar','revisor'],['aprovar','fundador']]);
   if(env.BAI_APPROVED_LOCAL_MODEL==='qwen3:4b'){
     run(process.execPath,['--test','tests/generative-pilot.test.mjs'],{env:{...env,PGUSER:'bai_app'}});
     await (await import('../tests/generative-edge.mjs')).verifyGenerativeEdge({base,password,db:check,root});
   }
   await (await import('../tests/commercial-edge.mjs')).verifyCommercial({base,password,db:check});
  }finally{await check.end();}
 }
 console.log('HTTP real: acesso protegido, login, dashboard e logout verificados.');
}finally{
 if(server&&server.exitCode===null){const closed=once(server,'exit');server.kill();await closed;}
 pgtool('pg_ctl',['stop','-m','fast','-w','-D',data]);
}
