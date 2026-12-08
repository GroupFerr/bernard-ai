import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes,randomUUID} from 'node:crypto';
import {pool} from '../lib/database.ts';
import {registerOffer,transition} from '../lib/workflow.ts';
import {encodePassword,matches} from '../lib/password.ts';
test('Credencial: sal único, conferência e mínimo',async()=>{
 const p=randomBytes(22).toString('hex');const h=await encodePassword(p);
 assert.notEqual(h,await encodePassword(p));assert.ok(await matches(p,h));assert.equal(await matches(p+'x',h),false);await assert.rejects(encodePassword('curta'));
});
test('PostgreSQL: oferta, revisão e decisão humana com histórico transacional',async()=>{
 assert.match(process.env.PGDATABASE||'',/^bai_test_[0-9]+$/);
 try{
  assert.deepEqual((await pool.query('SELECT version FROM migrations ORDER BY version')).rows,[{version:1},{version:2},{version:3},{version:4},{version:5},{version:6},{version:7},{version:8},{version:9},{version:10},{version:11},{version:12}]);
  assert.deepEqual((await pool.query("SELECT id,qualification FROM workforce WHERE qualification IS NOT NULL")).rows,[{id:'COM-01',qualification:'L4'}]);
  const actors=[];
  for(const role of ['fundador','analista','revisor']){
   const r=await pool.query('INSERT INTO accounts(login,role,password_hash) VALUES($1,$2,$3) RETURNING id,login,role',['teste_'+role,role,await encodePassword(randomBytes(24).toString('hex'))]);actors.push(r.rows[0]);
  }
  const [f,a,r]=actors;
  await assert.rejects(registerOffer(r,'Exemplo','fonte sintética'));await assert.rejects(registerOffer(a,' ','teste'));
  const requestId=randomUUID();const record=()=>registerOffer(a,'Oferta sintética','Fixture local autorizada',requestId);
  const id=await record();assert.equal(await record(),id);
  await assert.rejects(transition(f,id,'aprovar',0,'pulo de etapa'));
  await transition(a,id,'analisar',0,'Análise de teste');
  const parallel=await Promise.allSettled([1,2].map(()=>transition(a,id,'encaminhar',1,'Conferir parecer')));
  assert.equal(parallel.filter(x=>x.status==='fulfilled').length,1);
  await assert.rejects(transition(a,id,'revisar',2,'autorrevisão'));
  await transition(r,id,'devolver',2,'Falta comprovação');
  await transition(a,id,'analisar',3,'Análise corrigida');
  await transition(a,id,'encaminhar',4,'Segunda revisão');
  await transition(r,id,'revisar',5,'Evidência conferida');
  await assert.rejects(transition(a,id,'aprovar',6,'sem autoridade'));
  await transition(f,id,'aprovar',6,'Aceite final humano de teste');
  assert.equal((await pool.query('SELECT state FROM tasks WHERE id=$1',[id])).rows[0].state,'aprovada');
  assert.equal((await pool.query('SELECT count(*)::int n FROM audit_events WHERE task_id=$1',[id])).rows[0].n,8);
 }finally{await pool.end();}
});
