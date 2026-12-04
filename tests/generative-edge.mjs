import assert from 'node:assert/strict';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

export async function verifyGenerativeEdge({base,password,db,root}){
  const jobs=(await db.query("SELECT task_id,state FROM pilot_jobs WHERE mode='generative'")).rows;
  assert.equal(jobs.length,2);
  const valid=jobs.find(j=>j.state==='review').task_id;
  const invalid=jobs.find(j=>j.state==='blocked').task_id;
  const {chromium}=await import(pathToFileURL(process.env.BAI_PLAYWRIGHT).href);
  const browser=await chromium.launch({channel:'msedge',headless:true});
  const page=await browser.newPage();
  const action=page.getByRole('combobox',{name:'Ação',exact:true});
  async function login(role){
    await page.goto(base);await page.getByLabel('Identificador').fill('teste_'+role);
    await page.getByLabel('Senha',{exact:true}).fill(password);
    await page.getByRole('button',{name:'Entrar'}).click();
    await page.getByRole('heading',{name:'Dashboard executivo'}).waitFor();
  }
  async function logout(){await page.goto(base);await page.getByRole('button',{name:'Sair'}).click();await page.getByRole('heading',{name:'Acesso institucional'}).waitFor();}
  async function screens(label,stage){
    for(const route of ['/?area=rex','/headquarters']){
      await page.goto(base+route);await page.reload();
      const monitor=page.locator('section').filter({has:page.getByRole('heading',{name:'Piloto de análise de ofertas'})});
      for(const [id,text] of [[valid,label],[invalid,'Proposta bloqueada por divergência factual']]){
        const row=monitor.locator('li').filter({has:page.locator('a[href$="'+id+'"]')});
        assert.match(await row.innerText(),new RegExp(text));
        assert.match(await row.innerText(),/Generativa · 1\/1/);
      }
      await page.screenshot({path:join(root,stage+(route==='/'?'-os':'-hq')+'.png')});
    }
  }
  const open=id=>page.goto(base+'/?area=ofertas&id='+id);
  async function step(name,expected){
    await action.selectOption(name);await page.getByLabel('Justificativa ou evidência').fill('Revisão sintética '+name);
    await page.getByRole('button',{name:'Registrar ação'}).click();
    await page.locator('section small').filter({hasText:expected}).waitFor();
  }
  try{
    await page.goto(base);
    await page.getByLabel('Identificador').fill('COM-01');
    await page.getByLabel('Senha',{exact:true}).fill(password);
    await page.getByRole('button',{name:'Entrar'}).click();
    await page.getByRole('alert').filter({hasText:'Acesso recusado'}).waitFor();
    const humans=await db.query("SELECT count(*)::int AS n FROM accounts WHERE lower(login) IN ('com-01','lia')");
    assert.equal(humans.rows[0].n,0);
    await login('fundador');await screens('Proposta para revisão humana','generativa-revisao');
    await open(invalid);assert.equal(await action.count(),0);
    await open(valid);await page.getByText(/Estado temporal: indeterminado/).waitFor();
    await step('analisar','Analisada');await step('encaminhar','Em revisão');
    await logout();await login('revisor');await open(valid);await step('revisar','Aguardando aceite');
    assert.equal(await action.count(),0);await screens('aguardando aceite do fundador','generativa-revisada');
    await logout();await login('analista');await open(valid);assert.equal(await action.count(),0);
    await logout();await login('fundador');await open(valid);await step('aprovar','Aprovada');
    await screens('Oferta aceita pelo fundador','generativa-aceita');
    for(const [id,expected] of [[valid,['registrar:fundador','analisar:fundador','encaminhar:fundador','revisar:revisor','aprovar:fundador']],[invalid,['registrar:fundador']]]){
      const events=await db.query('SELECT action,role FROM audit_events JOIN accounts ON actor=accounts.id WHERE task_id=$1 ORDER BY seq',[id]);
      assert.deepEqual(events.rows.map(e=>e.action+':'+e.role),expected);
    }
    const final=await db.query("SELECT j.task_id,t.state,j.calls,j.reason,j.evidence->>'model' AS model FROM pilot_jobs j JOIN tasks t ON t.id=j.task_id WHERE j.mode='generative'");
    assert.ok(final.rows.every(j=>j.calls===1&&j.model==='qwen3:4b'));
    assert.equal(final.rows.find(j=>j.task_id===valid).state,'aprovada');
    assert.equal(final.rows.find(j=>j.task_id===invalid).reason,'factual_rejection');
    assert.equal(final.rows.find(j=>j.task_id===invalid).state,'registrada');
    await page.goto(base);
    await page.getByRole('button',{name:'Solicitar recomendação de Rex'}).click();
    await page.getByRole('link',{name:'Rex ∞ · Na fila'}).waitFor();
    await page.getByRole('button',{name:'Processar próximo piloto'}).click();
    await page.getByRole('button',{name:'Autorizar pesquisa de Lia'}).click();
    await page.getByText('Pesquisa encaminhada a Lia.',{exact:true}).waitFor();
    const delegation=await db.query("SELECT r.agent_id AS manager,r.calls,c.agent_id AS employee,c.calls AS child_calls,c.state FROM pilot_jobs c JOIN pilot_jobs r ON c.parent_mandate=r.id");
    assert.deepEqual(delegation.rows,[{manager:'Rex',calls:1,employee:'COM-01',child_calls:0,state:'queued'}]);
    console.log('Edge Rex: pesquisa autorizada pelo fundador e entregue na fila de COM-01.');
    console.log('Edge e SQL: proposta generativa, bloqueio factual, revisão e aceite presidencial conferidos em '+root);
  }finally{await browser.close();}
}
