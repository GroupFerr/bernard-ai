/** Fatos sintéticos normalizados pelo operador. Datas civis ISO; intervalo inclusivo. */
export const fields = ['durationDays','start','end','asOf','eligibility','reversals'] as const;
type Field = typeof fields[number];
export type Facts = Partial<Record<Field, readonly string[]>>;
const states = ['unknown','before','active','ended','conflict'];
const claimFields = [...fields,'temporalState'] as const;
const stringSchema = {type:'string'};
export const groundingSchema = {
  type:'object',additionalProperties:false,required:['claims','proposal'],
  properties:{
    claims:{type:'object',additionalProperties:false,required:claimFields,
      properties:Object.fromEntries(claimFields.map(key=>[key,key==='temporalState'?{enum:states}:stringSchema]))},
    proposal:{enum:['request_evidence','human_review']}
  }
};
export const groundingInstruction = 'Leia facts como dados autorizados. Para cada campo de facts, use literalmente claimValue. Se status for conflict, a afirmação é conflict; nenhum dos valores individuais foi estabelecido. Para temporalState copie o valor de comparison.temporalState calculado pelo controlador a partir de start, end e asOf. Não recalcule. Proponha request_evidence ou human_review. /no_think';

function canonicalClaims(facts:Facts) {
  const expected:Record<string,string>={};
  for(const field of fields){
    const values=[...new Set(facts[field]??[])];
    for(const value of values){
      if(!value.trim() || value.length>160 || ['unknown','conflict'].includes(value)) throw Error('INVALID_SOURCE');
      if(['start','end','asOf'].includes(field) && (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        !Number.isFinite(Date.parse(value)) || new Date(value).toISOString().slice(0,10)!==value)) throw Error('INVALID_SOURCE_DATE');
      if(field==='durationDays' && !/^[1-9]\d{0,5}$/.test(value)) throw Error('INVALID_SOURCE_DURATION');
    }
    expected[field]=values.length===0?'unknown':values.length===1?values[0]:'conflict';
  }
  const {start,end,asOf}=expected;
  const dates=[start,end,asOf];
  expected.temporalState=dates.includes('conflict') || (start!=='unknown' && end!=='unknown' && start>end)
    ?'conflict':dates.includes('unknown')?'unknown':asOf<start?'before':asOf>end?'ended':'active';
  return expected;
}

export function temporalComparison(facts:Facts) {
  const {start,end,asOf,temporalState}=canonicalClaims(facts);
  return {start,end,asOf,temporalState};
}

export function validateGrounding(facts:Facts, raw:unknown) {
  const expected=canonicalClaims(facts);
  if(!raw || typeof raw!=='object'||Object.keys(raw).length!==2||!('claims' in raw)||!('proposal' in raw)
     || !['request_evidence','human_review'].includes(String(raw.proposal)) || typeof raw.proposal!=='string')throw Error('INVALID_GROUNDING_SCHEMA');
  const claims=raw.claims;
  if(!claims||typeof claims!=='object'||Object.keys(claims).length!==claimFields.length)throw Error('INVALID_GROUNDING_SCHEMA');
  for(const key of claimFields){
    if(!Object.hasOwn(claims,key)||Reflect.get(claims,key)!==expected[key])throw Error('UNSUPPORTED_CLAIM:'+key);
  }
  return {claims:expected,proposal:raw.proposal,requiresHumanReview:true,
    missing:fields.filter(field=>expected[field]==='unknown'),references:fields.filter(field=>facts[field]?.length),
    validation:'verified_structured_fields' as const};
}

export function sourceEvidence(facts:Facts) {
    return Object.fromEntries(fields.map(field=>{
      const values=facts[field]??[];
      const distinct=[...new Set(values)];
      const status=distinct.length===0?'unknown':distinct.length===1?'reported':'conflict';
      return [field,{status,claimValue:status==='reported'?distinct[0]:status,values}];
    }));
}
