import {authorizeSyntheticReport} from '../lib/mercado-livre-report.ts';
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {authorizeSyntheticDelivery,syntheticSource} from '../lib/mercado-livre.ts';
import {pool} from '../lib/database.ts';
import {registerOffer} from '../lib/workflow.ts';

test('Mercado Livre: recibo único, origem local, escopo e integridade',async()=>{
  assert.match(process.env.PGDATABASE||'',/^bai_test_\d+$/);
  try {
    const {rows}=await pool.query("SELECT id,role,login FROM accounts WHERE login IN ('teste_fundador','teste_analista')");
    const founder=rows.find(a=>a.role==='fundador'), analyst=rows.find(a=>a.role==='analista');
    const task=await registerOffer(founder,'Pedido de teste',syntheticSource);
    const event={_id:randomUUID(),resource:'/orders/123',topic:'orders_v2',application_id:90001,user_id:90002,
      received:'2026-01-01T00:00:00.000Z',sent:'2026-01-01T00:00:00.000Z',attempts:1};
    const raw=JSON.stringify(event);
    const deliver=(body,actor=founder)=>authorizeSyntheticDelivery(actor.id,task,body)(body);
    assert.deepEqual((await Promise.all([deliver(raw),deliver(raw)])).sort(),['created','duplicate']);
    assert.equal(await deliver(JSON.stringify({...event,attempts:2})),'duplicate');
    const altered=JSON.stringify({...event,resource:'/orders/124'});
    assert.equal(await deliver(altered),'denied');
    assert.equal(await authorizeSyntheticDelivery(founder.id,task,raw)(altered),'denied');
    assert.equal(await deliver(raw,analyst),'denied');
    for(const patch of [{user_id:42},{application_id:42},{topic:'items'},{resource:'https://example.invalid'},{received:'2026-02-30T00:00:00.000Z'}])
      assert.equal(await deliver(JSON.stringify({...event,...patch})),'denied');
    assert.equal(await deliver('{'),'denied');
    assert.equal((await pool.query('SELECT id FROM integration_receipts WHERE task_id=$1',[task])).rowCount,1);
    const counts=await pool.query("SELECT action,count(*)::int AS n FROM audit_events WHERE task_id=$1 AND action LIKE 'ml.synthetic.%' GROUP BY action ORDER BY action",[task]);
    assert.deepEqual(counts.rows,[{action:'ml.synthetic.created',n:1},{action:'ml.synthetic.denied',n:9}]);
    const other=await registerOffer(founder,'Outra tarefa',syntheticSource);
    const elsewhere=JSON.stringify({...event,_id:randomUUID(),resource:'/orders/999'});
    assert.equal(await authorizeSyntheticDelivery(founder.id,other,elsewhere)(elsewhere),'created');
    assert.equal(await deliver(JSON.stringify({...event,_id:randomUUID()})),'created');
    const report={id:'R1',period:'2026-01',currency:'BRL',lines:[
      {order:'123',due:120,paid:90},{order:'999',due:100,paid:100}]};
    const body=JSON.stringify(report);
    const apply=(value,actor=founder)=>authorizeSyntheticReport(actor.id,task,value)(value);
    assert.equal(await apply(body,analyst),'denied');
    assert.equal(await authorizeSyntheticReport(founder.id,task,body)('{}'),'denied');
    assert.equal(await apply(JSON.stringify({...report,lines:[report.lines[0],report.lines[0]]})),'denied');
    assert.deepEqual((await Promise.all([apply(body),apply(body)])).sort(),['applied','duplicate']);
    assert.equal(await apply(JSON.stringify({...report,lines:[...report.lines].reverse()})),'duplicate');
    assert.equal(await apply(JSON.stringify({...report,period:'2026-02'})),'denied');
    const saved=await pool.query("SELECT evidence FROM audit_events WHERE task_id=$1 AND action='ml.report.applied.R1'",[task]);
    assert.equal(saved.rowCount,1);
    const {lines}=JSON.parse(saved.rows[0].evidence);
    assert.equal(lines.length,2);
    assert.ok((await pool.query('SELECT id FROM integration_receipts WHERE id=$1 AND task_id=$2 AND resource=$3',
      [lines[0].receipt,task,'/orders/123'])).rowCount);
    assert.deepEqual([lines[0].matched,lines[0].residual,lines[0].surplus],[90,30,0]);
    assert.equal(lines[1].receipt,null);
    assert.equal((await pool.query("SELECT seq FROM audit_events WHERE task_id=$1 AND action='ml.report.denied'",[task])).rowCount,4);
  } finally {await pool.end();}
});
