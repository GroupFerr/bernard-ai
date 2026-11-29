import {randomUUID} from 'node:crypto';
import {pool} from '../lib/database';
import {current} from '../lib/session';
import {pilotAction} from './pilot-actions';
const labels:Record<string,string>={queued:'Na fila',review:'Proposta para revisão humana',blocked:'Mandato inválido ou expirado',cancelled:'Cancelado'};
export default async function PilotMonitor({controls=false}:{controls?:boolean}){
  const actor=await current();
  if(!actor)return null;
  const jobs=await pool.query(`SELECT j.id,j.task_id,j.state,j.calls,w.name,j.result->>'observation' AS note
    FROM pilot_jobs j JOIN workforce w ON w.id=j.agent_id ORDER BY j.created_at DESC LIMIT 10`);
  const manage=controls&&actor.role==='fundador';
  return <section className="panel"><h2>Piloto de análise de ofertas</h2>
    <p>Execução determinística sob demanda. A decisão sobre a oferta continua no fluxo de revisão humana.</p>
    {manage&&<><form action={pilotAction}><input type="hidden" name="operation" value="enqueue"/><input type="hidden" name="requestId" value={randomUUID()}/><button>Criar piloto sintético</button></form>
    <form action={pilotAction}><input type="hidden" name="operation" value="run"/><button>Processar próximo piloto</button></form></>}
    {jobs.rows.length===0?<p>Nenhum piloto registrado.</p>:<ul>{jobs.rows.map(j=><li key={j.id}>
      <a href={'/?area=ofertas&id='+j.task_id}>{j.name} · {labels[j.state]}</a> · {j.calls}/1 chamada
      {j.note&&<p>{j.note}</p>}{manage&&j.state==='queued'&&<form action={pilotAction}>
        <input type="hidden" name="operation" value="cancel"/><input type="hidden" name="id" value={j.id}/><button>Cancelar piloto</button></form>}
    </li>)}</ul>}</section>;
}
