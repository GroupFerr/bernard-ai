import assert from 'node:assert/strict';
import {pool} from '../lib/database.ts';
import {enqueuePilot,runNextPilot,setPilotEnabled} from '../lib/pilot.ts';
assert.match(process.env.PGDATABASE||'',/^bai_test_[0-9]+$/);
const key=process.argv[3];
try {
  const actor=(await pool.query("SELECT id,role,login FROM accounts WHERE role='fundador'")).rows[0];
  if(process.argv[2]==='prepare'){
    await setPilotEnabled(actor,false);
    await enqueuePilot(actor,key);
    assert.equal(await runNextPilot(actor),'paused');
  }else{
    assert.equal(await runNextPilot(actor),'paused');
    await setPilotEnabled(actor,true);
    assert.equal(await runNextPilot(actor),'review');
    const id=await enqueuePilot(actor,key);
    assert.equal(await runNextPilot(actor),'empty');
    const {rows}=await pool.query('SELECT calls,state FROM pilot_jobs WHERE id=$1',[id]);
    assert.deepEqual(rows,[{calls:1,state:'review'}]);
    console.log('Reinício real: fila e pausa preservadas; uma leitura após liberação; reenvio sem renovação.');
  }
} finally {await pool.end();}
