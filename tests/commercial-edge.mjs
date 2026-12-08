import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

export async function verifyCommercial({base,password,db}){
  const {chromium}=await import(pathToFileURL(process.env.BAI_PLAYWRIGHT).href);
  const browser=await chromium.launch({channel:'msedge'});
  const page=await browser.newPage();
  async function login(role){
    await page.goto(base);
    await page.getByLabel('Identificador').fill('teste_'+role);
    await page.getByLabel('Senha',{exact:true}).fill(password);
    await page.getByRole('button',{name:'Entrar'}).click();
    await page.getByRole('heading',{name:'Dashboard executivo'}).waitFor();
  }
  async function act(action,state){
    await page.getByRole('combobox',{name:'Ação',exact:true}).selectOption(action);
    await page.getByLabel('Justificativa ou evidência').fill('Verificação sintética '+action);
    await page.getByRole('button',{name:'Registrar ação'}).click();
    await page.locator('section small').filter({hasText:new RegExp('^'+state+'$')}).waitFor();
  }
  async function logout(){await page.getByRole('button',{name:'Sair'}).click();await page.getByLabel('Identificador').waitFor();}
  try{
    await login('fundador');
    for(const label of ['Meta Ads','Pedidos e vendas','Financeiro','Configurações e integrações','Lojas e conexões']){
      await page.getByRole('link',{name:label,exact:true}).click();
      await page.getByRole('heading',{name:label,exact:true,level:1}).waitFor();
    }
    await page.getByLabel('Nome da loja').fill('Loja do ensaio');
    await page.getByRole('button',{name:'Cadastrar loja local'}).click();
    await page.getByText('Loja do ensaio · sem conexão externa').waitFor();
    await page.getByRole('link',{name:'Produtos',exact:true}).click();
    await page.getByRole('heading',{name:'Solicitar preparação de produto'}).waitFor();
    await page.getByRole('combobox',{name:'Loja',exact:true}).selectOption({label:'Loja do ensaio'});
    await page.getByLabel('Nome do produto').fill('Produto de homologação');
    await page.getByLabel('Custo unitário').fill('12,50');
    await page.getByLabel('Preço pretendido').fill('20');
    await page.getByRole('button',{name:'Cadastrar e solicitar preparação'}).click();
    await page.getByRole('heading',{name:'Preparação comercial'}).waitFor();
    assert.ok((await page.locator('section').filter({has:page.getByRole('heading',{name:'Preparação comercial'})}).getByText(/Margem bruta unitária/).textContent()).includes('37.5%'));
    const url=page.url(),id=new URL(url).searchParams.get('id');
    await act('analisar','Analisada');await act('encaminhar','Em revisão');
    await logout();await login('revisor');await page.goto(url);await act('revisar','Aguardando aceite');
    await logout();await login('fundador');await page.goto(url);await act('aprovar','Aprovada');
    const result=await db.query('SELECT p.mode,p.price_cents::int AS price,p.cost_cents::int AS cost,t.state,s.name FROM commercial_products p JOIN tasks t ON t.id=p.task_id JOIN commercial_stores s ON s.id=p.store_id WHERE t.id=$1',[id]);
    assert.deepEqual(result.rows,[{mode:'vendedor',price:2000,cost:1250,state:'aprovada',name:'Loja do ensaio'}]);
    const brief=await db.query("SELECT evidence FROM audit_events WHERE task_id=$1 AND action='preparar_produto'",[id]);
    assert.equal(brief.rowCount,1);
    assert.equal(new Set(JSON.parse(brief.rows[0].evidence).map(item=>item.owner)).size,6);
    await page.goto(base+'/?area=produtos');
    await page.getByRole('combobox',{name:'Modalidade'}).selectOption('afiliado');
    await page.getByLabel('URL do produto').fill('https://example.invalid/item-sintetico');
    await page.getByRole('button',{name:'Cadastrar e solicitar preparação'}).click();
    await page.getByText(/Comissão depende de comprovação/).waitFor();
    await page.goto(base+'/?area=afiliados');
    await page.getByText('Vincular link oficial de divulgação').click();
    await page.getByLabel('Link de afiliado',{exact:true}).fill('https://meli.la/ensaio-local');
    await page.getByRole('button',{name:'Salvar link'}).click();
    await page.getByRole('link',{name:/Abrir link de Mercado Livre/}).waitFor();
    const report={name:'extrato-teste.csv',mimeType:'text/csv',buffer:Buffer.from('referencia;data;venda_brl;comissao_brl\nsintetico-01;2026-01-10;100,00;8,50')};
    for(const expected of [1,0]){
      await page.getByLabel('Arquivo CSV deste produto').setInputFiles(report);
      await page.getByRole('button',{name:'Importar vendas'}).click();
      await page.getByRole('status').filter({hasText:expected+' vendas novas'}).waitFor();
    }
    const conflict={...report,buffer:Buffer.from('referencia;data;venda_brl;comissao_brl\na-novo;2026-01-10;20;2\nsintetico-01;2026-01-10;100;99')};
    await page.getByLabel('Arquivo CSV deste produto').setInputFiles(conflict);
    await page.getByRole('button',{name:'Importar vendas'}).click();
    await page.getByRole('alert').filter({hasText:'dados diferentes'}).waitFor();
    assert.deepEqual((await db.query('SELECT count(*)::int n,sum(commission_cents)::int commission FROM affiliate_sales')).rows,[{n:1,commission:850}]);
    await (await import('./intelligence-edge.mjs')).verifyIntelligence(page,base,db);
    console.log('Edge e PostgreSQL: loja, produto, margem, revisão independente e aceite presidencial confirmados.');
  }finally{await browser.close();}
}
