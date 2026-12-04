import test from 'node:test';
import assert from 'node:assert/strict';
import {indicators,measures} from '../lib/intelligence.ts';
const row=(...numbers)=>Object.fromEntries(measures.map((key,i)=>[key,numbers[i]??null]));
test('Agrega valores antes de calcular indicadores e preserva métricas ausentes',()=>{
 const summary=indicators([row(10,100,10,1,2,5),row(90,900,20,null,3,195)]);
 assert.equal(summary['CTR (%)'],3);
 assert.equal(summary['CPA (R$)'],20);
 assert.equal(summary.ROAS,2);
 assert.equal(summary.Leads,null);
 assert.equal(summary['CPM (R$)'],100);
});
test('Distingue zero observado, denominador zero e ausência de observações',()=>{
 assert.ok(Object.values(indicators([])).every(n=>n===null));
 const zero=indicators([row(0,1,0,0,0,0)]);
 assert.equal(zero['CTR (%)'],0);
 assert.equal(zero['CPC (R$)'],null);
 assert.equal(zero.ROAS,null);
});
