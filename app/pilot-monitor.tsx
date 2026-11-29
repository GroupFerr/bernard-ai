import {randomUUID} from 'node:crypto';
import {pool} from '../lib/database';
import {current} from '../lib/session';
import {pilotAction} from './pilot-actions';
const labels:Record<string,string>={queued:'Na fila',review:'Proposta para revisão humana',blocked:'Mandato inválido ou expirado',cancelled:'Cancelado'};
export default async function PilotMonitor({controls=false}:{controls?:boolean}){
  const actor=await current();
  if(!actor)return null;
  const jobs=await pool.query(`SELECT j.id,j.task_id,j.state,j.calls,w.name,j.result->>'observation' AS note,t.state AS task_state
    FROM pilot_jobs j JOIN workforce w ON w.id=j.agent_id JOIN tasks t ON t.id=j.task_id ORDER BY j.created_at DESC LIMIT 10`);
  const manage=controls&&actor.role==='fundador';
  const policy=await pool.query("SELECT enabled FROM pilot_policy WHERE capability='offer.inspect.v1'");
  const enabled=policy.rows[0]?.enabled===true;
  return <section className="panel"><h2>Piloto de análise de ofertas</h2>
    <p>Execução determinística sob demanda. A decisão sobre a oferta continua no fluxo de revisão humana.</p>
    {manage&&<><form action={pilotAction}><input type="hidden" name="operation" value="enqueue"/><input type="hidden" name="requestId" value={randomUUID()}/><button>Criar piloto sintético</button></form>
    <form action={pilotAction}><input type="hidden" name="operation" value="run"/><button disabled={!enabled}>Processar próximo piloto</button></form>
    <form action={pilotAction}><input type="hidden" name="operation" value={enabled?'pause':'resume'}/><button>{enabled?'Pausar execução de Lia':'Liberar execução de Lia'}</button></form></>}
    {!enabled&&<p role="status">Execução de Lia pausada pela política local.</p>}
    {jobs.rows.length===0?<p>Nenhum piloto registrado.</p>:<ul>{jobs.rows.map(j=><li key={j.id}>
      <a href={'/?area=ofertas&id='+j.task_id}>{j.name} · {j.state==='review'&&j.task_state==='aprovada'?'Oferta aceita pelo fundador':j.state==='review'&&j.task_state==='recusada'?'Oferta recusada pelo fundador':labels[j.state]}</a> · {j.calls}/1 chamada
      {j.note&&<p>{j.note}</p>}{manage&&j.state==='queued'&&<form action={pilotAction}>
        <input type="hidden" name="operation" value="cancel"/><input type="hidden" name="id" value={j.id}/><button>Cancelar piloto</button></form>}
    </li>)}</ul>}</section>;
}
