import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGrounding} from '../lib/pilot-grounding.ts';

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
