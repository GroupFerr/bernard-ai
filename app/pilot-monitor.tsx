import {randomUUID} from 'node:crypto';
import {pool} from '../lib/database';
import {current} from '../lib/session';
import {pilotAction} from './pilot-actions';
import {pilotStatus} from '../lib/pilot-status';
export default async function PilotMonitor({controls=false}:{controls?:boolean}){
  const actor=await current();
  if(!actor)return null;
  const jobs=await pool.query(`SELECT j.id,j.task_id,j.state,j.mode,j.agent_id,j.result->>'proposal' AS proposal,EXISTS(SELECT 1 FROM pilot_jobs child WHERE child.parent_mandate=j.id) AS routed,j.reason,j.calls,w.name,j.result->>'observation' AS note,t.state AS task_state
    FROM pilot_jobs j JOIN workforce w ON w.id=j.agent_id JOIN tasks t ON t.id=j.task_id ORDER BY j.created_at DESC LIMIT 10`);
  const lia=await pool.query("SELECT qualification FROM workforce WHERE id='COM-01'");
  const manage=controls&&actor.role==='fundador';
  const policy=await pool.query("SELECT enabled FROM pilot_policy WHERE capability='offer.inspect.v1'");
  const enabled=policy.rows[0]?.enabled===true;
  return <section className="panel"><h2>Piloto de análise de ofertas</h2>
    <p>{lia.rows[0]?.qualification==='L4'&&'Lia · L4 · Inteligência generativa validada. '}Execução sob demanda. A decisão sobre a oferta continua no fluxo de revisão humana.</p>
    {manage&&<><form action={pilotAction}><input type="hidden" name="operation" value="enqueue"/><input type="hidden" name="requestId" value={randomUUID()}/><button>Criar piloto sintético</button></form>
    {process.env.BAI_APPROVED_LOCAL_MODEL==="qwen3:4b"&&<form action={pilotAction}><input type="hidden" name="operation" value="generative"/><input type="hidden" name="requestId" value={randomUUID()}/><button>Criar piloto generativo</button></form>}
    {process.env.BAI_APPROVED_LOCAL_MODEL==="qwen3:4b"&&<form action={pilotAction}><input type="hidden" name="operation" value="rex"/><input type="hidden" name="requestId" value={randomUUID()}/><button>Solicitar recomendação de Rex</button></form>}
    <form action={pilotAction}><input type="hidden" name="operation" value="run"/><button disabled={!enabled}>Processar próximo piloto</button></form>
    <form action={pilotAction}><input type="hidden" name="operation" value={enabled?'pause':'resume'}/><button>{enabled?'Pausar execução dos pilotos':'Liberar execução dos pilotos'}</button></form></>}
    {!enabled&&<p role="status">Execução dos pilotos pausada pela política local.</p>}
    {jobs.rows.length===0?<p>Nenhum piloto registrado.</p>:<ul>{jobs.rows.map(j=><li key={j.id}>
      <a href={'/?area=ofertas&id='+j.task_id}>{j.name} · {pilotStatus(j.state,j.reason,j.task_state)}</a> · {j.mode==='generative'?'Generativa':'Determinística'} · {j.calls}/1 chamada
      {j.agent_id==='Rex'&&j.state==='review'&&<p>{j.proposal==='request_evidence'?'Recomendação: solicitar evidências da oferta.':'Recomendação: encaminhar para revisão humana.'}</p>}
      {j.routed&&<p>Pesquisa encaminhada a Lia.</p>}
      {manage&&enabled&&j.agent_id==='Rex'&&j.state==='review'&&j.task_state==='registrada'&&j.proposal==='request_evidence'&&!j.routed&&<form action={pilotAction}><input type="hidden" name="operation" value="route"/><input type="hidden" name="id" value={j.id}/><button>Autorizar pesquisa de Lia</button></form>}
      {j.note&&<p>{j.note}</p>}{manage&&j.state==='queued'&&<form action={pilotAction}>
        <input type="hidden" name="operation" value="cancel"/><input type="hidden" name="id" value={j.id}/><button>Cancelar piloto</button></form>}
    </li>)}</ul>}</section>;
}
