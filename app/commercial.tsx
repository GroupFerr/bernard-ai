import {Ads,Weekly,type Filters} from './intelligence';
import Affiliates from './affiliates';
import Tower from './tower';
import Link from 'next/link';
import {randomUUID} from 'node:crypto';
import {pool} from '../lib/database';
import {productRequest,registerStore} from './commercial-actions';

export const commercialAreas={afiliados:'Central de afiliados',intel:'Inteligência semanal',inicio:'Dashboard executivo',produtos:'Produtos',lojas:'Lojas e conexões',vendas:'Pedidos e vendas',ads:'Meta Ads',financeiro:'Financeiro',config:'Configurações e integrações'};
const money=(value:number|string|null)=>value===null?'A informar':new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'}).format(Number(value)/100);

export async function ProductBrief({taskId}:{taskId:string}){
  const {rows:[p]}=await pool.query('SELECT p.*,o.title,s.name AS store FROM commercial_products p JOIN tasks t ON t.id=p.task_id JOIN offers o ON o.id=t.offer_id LEFT JOIN commercial_stores s ON s.id=p.store_id WHERE p.task_id=$1',[taskId]);
  if(!p)return null;
  const spread=p.mode==='vendedor'&&p.cost_cents!==null&&p.price_cents!==null?Number(p.price_cents)-Number(p.cost_cents):null;
  return <section className="panel"><h2>Preparação comercial</h2><p>{p.mode} · {p.store||'Loja a definir'}</p><dl>
    <dt>Rex · coordenação</dt><dd>Solicitação interna vinculada ao histórico e à revisão desta tarefa.</dd>
    <dt>Lia · fonte e fornecedor</dt><dd>{p.supplier||'Fornecedor a identificar'} · {p.source_url||'Seleção manual'}</dd>
    <dt>Welington · enquadramento comercial</dt><dd>{p.category||'Categoria a definir'} · {p.mode==='afiliado'?'Verificar elegibilidade, atribuição e comissão.':'Verificar disponibilidade e condições do fornecedor.'}</dd>
    <dt>Richard Louid e Íris · conteúdo para revisão</dt><dd>{p.title}<br/>{p.description||'Descrição a preparar com base na fonte.'}<br/>{p.image_url?<a href={p.image_url} rel="noreferrer" target="_blank">Referência de imagem informada</a>:'Sem imagem informada.'}</dd>
    <dt>Caio · estimativa em reais</dt><dd>Custo: {money(p.cost_cents)} · Preço pretendido: {money(p.price_cents)}. {p.mode==='afiliado'?'Comissão depende de comprovação pelo programa.':'Margem bruta unitária antes de taxas: '+money(spread)+(spread!==null&&Number(p.price_cents)>0?' ('+(100*spread/Number(p.price_cents)).toFixed(1)+'%)':'')}</dd>
    {p.notes&&<><dt>Informações complementares</dt><dd>{p.notes}</dd></>}
  </dl></section>;
}

export async function Commercial({area,founder,filters}:{area:keyof typeof commercialAreas;founder:boolean;filters:Filters}){
  if(area==='afiliados')return <Affiliates founder={founder} importados={filters.importados}/>;
  if(area==='intel')return <Weekly founder={founder}/>;
  if(area==='ads')return <Ads founder={founder} filters={filters}/>;
  if(area==='inicio'){
    const {rows:[s]}=await pool.query(`SELECT count(*)::int AS products,count(*) FILTER(WHERE t.state='em_revisao')::int AS review,
      count(*) FILTER(WHERE t.state='aprovada')::int AS approved FROM commercial_products p JOIN tasks t ON t.id=p.task_id`);
    const stages=(await pool.query('SELECT t.state,count(*)::int AS n FROM commercial_products p JOIN tasks t ON t.id=p.task_id GROUP BY t.state')).rows;
    return <><section className="command-hero"><div><small>OPERAÇÕES COMERCIAIS</small><h2>Mercado <em>em foco.</em></h2><p>Acompanhe seus produtos, as vendas atribuídas e a preparação das próximas ofertas.</p><Link href="/?area=afiliados">Abrir central de afiliados <span aria-hidden>↗</span></Link></div><Tower/></section><nav className="market-links" aria-label="Atalhos comerciais"><Link href="/?area=intel">Pesquisar oportunidades <span>↗</span></Link><Link href="/?area=produtos">Preparar produtos <span>↗</span></Link><Link href="/?area=afiliados">Integrar relatórios de vendas <span>↗</span></Link></nav><section className="metrics">{[['Produtos',s.products],['Em revisão',s.review],['Aprovados internamente',s.approved]].map(([label,n])=><div key={label}><small>{label}</small><strong>{n}</strong></div>)}</section><section className="panel pipeline"><h2>Fluxo de preparação</h2>{Object.entries({registrada:'Entrada',analisada:'Em análise',em_revisao:'Revisão',aguarda_aceite:'Aceite',aprovada:'Aprovada',recusada:'Recusada'}).map(([key,label])=>{const n=stages.find(r=>r.state===key)?.n??0;return <div key={key}><span>{label}</span><meter min={0} max={Math.max(1,s.products)} value={n} aria-label={label}/><strong>{n}</strong></div>})}</section><section className="panel"><h2>Atividade operacional</h2><p><Link href="/?area=produtos">Abrir catálogo e solicitar preparação</Link></p><Link href="/?area=rex">Abrir Rex Command</Link></section></>;
  }
  if(area==='produtos'||area==='lojas'){
    const stores=(await pool.query('SELECT id,name FROM commercial_stores ORDER BY name')).rows;
    if(area==='lojas')return <section className="panel"><h2>Lojas locais</h2>{stores.length?<ul>{stores.map(s=><li key={s.id}>{s.name} · sem conexão externa</li>)}</ul>:<p>Nenhuma loja cadastrada.</p>}{founder&&<form action={registerStore}><label>Nome da loja<input name="name" required maxLength={100}/></label><button>Cadastrar loja local</button></form>}<p><Link href="/?area=config">Consultar requisitos de conexão</Link></p></section>;
    const {rows}=await pool.query('SELECT o.title,t.state,p.task_id,p.mode FROM commercial_products p JOIN tasks t ON t.id=p.task_id JOIN offers o ON o.id=t.offer_id ORDER BY o.created_at DESC');
    return <>{founder&&<section className="panel"><h2>Solicitar preparação de produto</h2><form action={productRequest}><input type="hidden" name="requestId" value={randomUUID()}/><label>Modalidade<select name="mode" defaultValue={filters.modo==='afiliado'?'afiliado':'vendedor'} aria-label="Modalidade"><option value="vendedor">Vendedor</option><option value="afiliado">Afiliado</option></select></label><label>Loja<select name="store" aria-label="Loja"><option value="">A definir</option>{stores.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}</select></label>
      <label>Nome do produto<input name="title" maxLength={160}/></label><label>URL do produto<input type="url" name="url" maxLength={500}/></label>
      <label>Fornecedor<input name="supplier" maxLength={160}/></label><label>Categoria proposta<input name="category" maxLength={120}/></label>
      <label>Descrição proposta<textarea name="description" maxLength={2000}/></label><label>URL da imagem disponível<input type="url" name="image" maxLength={500}/></label>
      <label>Custo unitário (R$)<input name="cost" inputMode="decimal"/></label><label>Preço pretendido (R$)<input name="price" inputMode="decimal"/></label>
      <label>Informações complementares<textarea name="notes" maxLength={2000}/></label><button>Cadastrar e solicitar preparação</button></form></section>}
      <section className="panel"><h2>Catálogo interno</h2>{rows.length?<table><thead><tr><th>Produto</th><th>Modalidade</th><th>Estado da tarefa</th></tr></thead><tbody>{rows.map(p=><tr key={p.task_id}><td><Link href={'/?area=ofertas&id='+p.task_id}>{p.title}</Link></td><td>{p.mode}</td><td>{p.state.replaceAll('_',' ')}</td></tr>)}</tbody></table>:<p>Nenhum produto cadastrado.</p>}</section></>;
  }
  if(area==='config')return <section className="panel"><h2>Conexões externas</h2><Link href="/?area=afiliados">Configurar relatórios de afiliados ↗</Link><dl><dt>Mercado Livre · desconectado</dt><dd>Cadastre a loja local. Para publicar como vendedor, autorize a aplicação via OAuth e valide categoria, atributos, imagens e estoque. Para afiliação, confira anúncio elegível, comissão e perfil habilitado.</dd><dt>Meta Marketing API · desconectada</dt><dd>Identifique a conta de anúncios e os ativos autorizados. Leitura de desempenho requer ads_read; gestão requer ads_management e mandato de orçamento.</dd></dl><Link href="/?area=lojas">Gerenciar lojas locais</Link></section>;
  if(area==='financeiro'){
    const {rows}=await pool.query(`SELECT o.title,p.mode,p.cost_cents,p.price_cents,p.task_id FROM commercial_products p
      JOIN tasks t ON t.id=p.task_id JOIN offers o ON o.id=t.offer_id ORDER BY o.created_at DESC`);
    return <><section className="panel"><h2>Resultado realizado</h2><p>Receita, custos realizados, comissões e resultado líquido aguardam vendas e lançamentos conciliados.</p></section>
      <section className="panel"><h2>Estimativas por produto</h2>{rows.length?<table><thead><tr><th>Produto</th><th>Custo informado</th><th>Preço pretendido</th><th>Margem bruta unitária</th></tr></thead><tbody>{rows.map(p=><tr key={p.task_id}><td><Link href={'/?area=ofertas&id='+p.task_id}>{p.title}</Link></td><td>{money(p.cost_cents)}</td><td>{money(p.price_cents)}</td><td>{p.mode==='afiliado'?'Depende da comissão':money(p.price_cents===null||p.cost_cents===null?null:Number(p.price_cents)-Number(p.cost_cents))}</td></tr>)}</tbody></table>:<p>Nenhum produto cadastrado para estimativa.</p>}</section></>;
  }
  const copy={vendas:['Pedidos e vendas','Nenhum pedido comercial importado. A entrada de notificações está qualificada somente com dados sintéticos.'],ads:['Campanhas e anúncios','Conta de anúncios desconectada. Investimento, impressões, cliques e conversões indisponíveis.'],financeiro:['Resultado comercial','Receitas, custos realizados, comissões, estornos e resultado líquido aguardam uma fonte comercial conciliada. Os custos e preços propostos estão nas fichas do catálogo.']};
  return <section className="panel"><h2>{copy[area][0]}</h2><p>{copy[area][1]}</p><Link href="/?area=config">Consultar requisitos de integração</Link></section>;
}
