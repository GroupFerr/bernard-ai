'use client';
import {useEffect,useRef,useState,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import Link from 'next/link';
import {floors} from '../../lib/hq-floors';
import type {Person,Assignment} from '../../lib/hq';
import {pilotStatus} from '../../lib/pilot-status';
import Scene from './scene';
const states:Record<string,string>={registrada:'Registrada',analisada:'Analisada',em_revisao:'Em revisão',aguarda_aceite:'Aguardando aceite',aprovada:'Aprovada',recusada:'Recusada'};
export default function Directory({people,divisions,tasks,asOf}:{people:Person[],divisions:string[],tasks:Assignment[],asOf:string}){
  const [floor,select]=useState(0),[query,search]=useState(''),[person,inspect]=useState('');
  const [busy,start]=useTransition(); const router=useRouter();
  const residents=people.filter(p=>p.floor===floor);
  const selected=residents.find(p=>p.id===person);

  const norm=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('pt-BR');
  const matches=(s:string)=>norm(s).includes(norm(query.trim()));
  const audio=useRef<AudioContext|null>(null);
  const [sound,setSound]=useState(false);
  useEffect(()=>()=>{if(audio.current)void audio.current.close().catch(()=>{});},[]);
  async function toggleSound(){
    if(sound){setSound(false);return;}
    try{audio.current??=new AudioContext();await audio.current.resume();setSound(true);}catch{setSound(false);}
  }
  function go(n:number){
    if(n!==floor&&sound&&audio.current?.state==='running'){
      const ctx=audio.current,t=ctx.currentTime,osc=ctx.createOscillator(),gain=ctx.createGain();
      osc.frequency.setValueAtTime(n>floor?440:550,t);osc.frequency.setValueAtTime(n>floor?550:440,t+.08);
      gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.045,t+.02);gain.gain.exponentialRampToValueAtTime(.001,t+.18);
      osc.connect(gain);gain.connect(ctx.destination);osc.start(t);osc.stop(t+.19);
      osc.onended=()=>{osc.disconnect();gain.disconnect();};
    }
    select(n);inspect('');
  }
  return <><div className="hq-grid"><section className="panel"><label>Buscar andar, identidade ou divisão<input type="search" value={query} onChange={e=>search(e.target.value)}/></label>
  <label>Nível<select value={floor} onChange={e=>go(Number(e.target.value))}>{floors.map((name,i)=><option key={i} value={i}>{i===0?'Térreo':i} · {name}</option>)}</select></label>
  {query.trim()&&<section><h2>Resultados</h2>{floors.flatMap((n,i)=>matches(i+' '+n)?[<button key={i} onClick={()=>go(i)}>{i} · {n}</button>]:[])}
  {people.filter(p=>matches([p.id,p.name,p.position,p.division].join(' '))).map(p=><button key={p.id} onClick={()=>{go(p.floor);inspect(p.id)}}>{p.name} · {p.floor}</button>)}
  <p>{divisions.filter(matches).join(' · ')}</p></section>}
  <h2>Divisões</h2><p>{divisions.join(' · ')}</p></section>
  <section className="panel"><h2>{floor===0?'Térreo':'Andar '+floor} · {floors[floor]}</h2>
  <Scene floor={floor} people={residents} onFloor={go} onPerson={inspect}/>
  <button className="quiet" aria-pressed={sound} onClick={toggleSound}>Som do elevador · {sound?'ligado':'desligado'}</button>
  <h3>Diretório do nível</h3>{residents.map(p=><button key={p.id} onClick={()=>inspect(p.id)}>{p.name}</button>)}{!residents.length&&<p>Sem identidade digital vinculada a este nível.</p>}
  {selected&&<p role="status">{selected.name} · {selected.position} · {selected.division||'Diretoria'} · Supervisão: {selected.supervisor}.
    {' '}{selected.qualification==='L4'?'L4 · Inteligência generativa validada.':selected.deterministic_verified?'L3 · Execução determinística verificada.':selected.id==='COM-01'?'L2 · Piloto configurado.':'L0 · Identidade cadastrada.'}
    {selected.id==='COM-01'&&(' Capacidade de leitura '+(selected.pilot_enabled?'liberada.':'pausada.'))}
    {selected.latest&&(' Último piloto '+(selected.latest.mode==='generative'?'generativo':'determinístico')+': '+pilotStatus(selected.latest.state,selected.latest.reason,selected.latest.task)+'.')}
    {' '}Execução autônoma desativada. Tarefas sob responsabilidade deste posto na fila consultada: {tasks.filter(t=>t.assigned===selected.id).length}.</p>}</section></div>
  <section className="panel"><h2>Fila operacional</h2><p>Última leitura em <time dateTime={asOf}>{asOf.replace('T',' ').slice(0,19)} UTC</time>. Até 100 tarefas recentes. Responsabilidade institucional registrada.</p>
  <button disabled={busy} onClick={()=>start(()=>router.refresh())}>{busy?'Atualizando…':'Atualizar consulta'}</button>
  {tasks.length?<table><thead><tr><th>Oferta</th><th>Responsável</th><th>Estado</th></tr></thead><tbody>{tasks.map(t=><tr key={t.id}><td><Link href={'/?area=ofertas&id='+t.id}>{t.title}</Link></td><td>{t.assigned}</td><td>{states[t.state]??'Estado indisponível'}</td></tr>)}</tbody></table>:<p>Nenhuma tarefa registrada nesta consulta.</p>}</section></>;
}
