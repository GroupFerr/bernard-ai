import test from 'node:test';
import assert from 'node:assert/strict';
import {temporalComparison,validateGrounding} from '../lib/pilot-grounding.ts';

const absent={durationDays:'unknown',start:'unknown',end:'unknown',asOf:'unknown',eligibility:'unknown',reversals:'unknown',temporalState:'unknown'};
const answer=claims=>({claims:{...absent,...claims},proposal:'human_review'});
test('qualquer duração isolada mantém lacunas e estado indeterminado',()=>{
  for(const value of ['1','7','30']){
    const facts={durationDays:[value]};
    assert.deepEqual(validateGrounding(facts,answer({durationDays:value})).missing,['start','end','asOf','eligibility','reversals']);
    for(const claim of [{temporalState:'active'},{temporalState:'ended'},{start:'2026-11-01'},{eligibility:value},{reversals:'permitidas'}]){
      assert.throws(()=>validateGrounding(facts,answer({durationDays:value,...claim})),/UNSUPPORTED_CLAIM/);
    }
  }
});
test('comparação civil inclusiva exige ambas as datas e uma referência',()=>{
  const start='2026-11-02',end='2026-11-07';
  for(const [asOf,temporalState] of [['2026-11-01','before'],[start,'active'],[end,'active'],['2026-11-08','ended']]){
    validateGrounding({start:[start],end:[end],asOf:[asOf]},answer({start,end,asOf,temporalState}));
  }
  validateGrounding({start:[start]},answer({start}));
  assert.throws(()=>validateGrounding({start:['2026-02-30']},answer({})),/INVALID_SOURCE_DATE/);
});
test('conflitos, ausências e referência a campo incorreto',()=>{
  validateGrounding({},answer({}));
  const facts={eligibility:['Brasil','Portugal']};
  validateGrounding(facts,answer({eligibility:'conflict'}));
  assert.throws(()=>validateGrounding(facts,answer({eligibility:'Brasil'})),/UNSUPPORTED_CLAIM/);
  assert.throws(()=>validateGrounding({}, {...answer({}),execute:true}),/INVALID_GROUNDING_SCHEMA/);
});
test('contexto temporal vincula a classificação às três datas e rejeita divergência do modelo',()=>{
  const start='2028-02-28',end='2028-03-01';
  for(const [asOf,state] of [['2028-02-27','before'],[start,'active'],['2028-02-29','active'],[end,'active'],['2028-03-02','ended']]){
    const facts={start:[start],end:[end],asOf:[asOf]};
    assert.deepEqual(temporalComparison(facts),{start,end,asOf,temporalState:state});
    assert.throws(()=>validateGrounding(facts,answer({start,end,asOf,temporalState:'unknown'})),/UNSUPPORTED_CLAIM:temporalState/);
  }
  assert.equal(temporalComparison({durationDays:['9']}).temporalState,'unknown');
  assert.equal(temporalComparison({start:[end],end:[start]}).temporalState,'conflict');
  assert.equal(temporalComparison({asOf:[start,end]}).temporalState,'conflict');
  assert.throws(()=>temporalComparison({end:['2027-02-29']}),/INVALID_SOURCE_DATE/);
});
