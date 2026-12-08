import assert from 'node:assert/strict';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const desktops = [[1920,1080], [1600,900], [1366,768]];
const title = 'Oferta sintética pelo navegador';

export async function browserCheck({base, password, root}) {
  const {chromium} = await import(pathToFileURL(process.env.BAI_PLAYWRIGHT).href);
  const browser = await chromium.launch({channel:'msedge', headless:true});
  const context = await browser.newContext({reducedMotion:'reduce'});
  const page = await context.newPage();
  const errors = [];
  page.on('response', response => {
    if (response.status() >= 400) console.warn('Edge HTTP', response.status(), new URL(response.url()).pathname);
  });
  page.on('pageerror', error => errors.push(error.message));
  const control = page.getByRole('combobox', {name:'Ação', exact:true});
  const detail = page.locator('section').filter({has:page.getByRole('heading',{name:title,exact:true})});
  const state = detail.locator('small');
  let taskId;
  let inspectedDesign=false;

  async function capture(stage) {
    for (const [width,height] of desktops) {
      await page.setViewportSize({width,height});
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),stage+' '+width);
      const rail = page.locator('aside');
      if (await rail.count()) {
        const railBox = await rail.boundingBox();
        const mainBox = await page.locator('main').boundingBox();
        assert.ok(railBox.x + railBox.width <= mainBox.x, 'Menu sobre o conteúdo em '+stage+' '+width);
      }
      await page.screenshot({path:join(root,stage+'-'+width+'.png'),fullPage:true});
    }
  }
  async function designReview(){
    await page.setViewportSize({width:1440,height:900});
    for(const area of ['inicio','afiliados','rex','intel','produtos','lojas','vendas','ads','financeiro','equipe','guardian','config','ofertas','headquarters']){
      await page.goto(area==='headquarters'?base+'/headquarters':base+'/?area='+area);
      await page.locator('h1').waitFor();
      if(area==='headquarters')await page.locator('canvas').waitFor();
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),area);
      await page.screenshot({path:join(root,'visual-'+area+'.png')});
    }
    await page.goto(base+'/?area=inicio');
    await page.getByRole('button',{name:'Menu',exact:true}).click();
    await page.getByRole('dialog').getByRole('link',{name:/Central de afiliados/}).click();
    await page.getByRole('heading',{name:'Central de afiliados',exact:true}).waitFor();
    await page.goto(base+'/?area=inicio');
    await page.getByRole('button',{name:'Recolher navegação'}).click();
    await page.getByRole('button',{name:'Expandir navegação'}).click();
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'dashboard móvel');
    await page.screenshot({path:join(root,'visual-mobile.png')});
    await page.setViewportSize({width:1440,height:900});
    await page.goto(base+'/?area=rex');
  }
  async function login(role, credential=password) {
    await page.goto(base);
    await page.getByLabel('Identificador').fill('teste_'+role);
    await page.getByLabel('Senha',{exact:true}).fill(credential);
    await page.getByRole('button',{name:'Entrar'}).click();
    if (credential===password) {await page.getByRole('heading',{name:'Dashboard executivo'}).waitFor(); await page.goto(base+'/?area=rex');if(role==='fundador'&&!inspectedDesign){await designReview();inspectedDesign=true;}}
    else await page.getByRole('alert').filter({hasText:'Acesso recusado'}).waitFor();
  }
  async function openTasks() {
    await page.getByRole('link',{name:'Ofertas e tarefas'}).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('heading',{name:'Ofertas e tarefas'}).waitFor();
  }
  async function openOffer() {
    await openTasks();
    await page.getByRole('link',{name:title,exact:true}).click();
    await detail.waitFor();
    assert.equal(new URL(page.url()).searchParams.get('id'),taskId);
  }
  async function inspectHQ(expected, inspectScene=false) {
    const view=await page.context().newPage();
    view.on('pageerror',error=>errors.push(error.message));
    try {
      await view.setViewportSize({width:1366,height:768});
      await view.goto(base+'/headquarters');
      const row=view.getByRole('row').filter({has:view.getByRole('link',{name:title,exact:true})});
      await row.getByRole('cell',{name:expected,exact:true}).waitFor();
      assert.equal(new URL(await row.getByRole('link').getAttribute('href'),base).searchParams.get('id'),taskId);
      if(inspectScene){
        const level=view.getByRole('combobox',{name:'Nível',exact:true});
        assert.equal(await level.locator('option').count(),47);
        await view.locator('canvas').waitFor();
        const before=await view.evaluate(()=>performance.memory?.usedJSHeapSize);
        for(let i=0;i<47;i++){
          await level.selectOption(String(i));
          await view.getByRole('heading',{name:new RegExp(i===0?'^Térreo':'^Andar '+i+' ·')}).waitFor();
        }
        await level.selectOption('9');
        await view.getByRole('button',{name:'Lia',exact:true}).click();
        await view.getByRole('status').filter({hasText:'Welington'}).waitFor();
        await view.getByRole('button',{name:'Ampliar'}).click();
        await view.getByRole('button',{name:'Direita'}).click();
        await view.getByRole('button',{name:'Centralizar'}).click();
        console.log('HQ heap JS antes/depois dos níveis (bytes)',before,await view.evaluate(()=>performance.memory?.usedJSHeapSize));
        for(const [width,height] of desktops) {
          await view.setViewportSize({width,height});
          await view.screenshot({path:join(root,'hq-'+width+'.png'),fullPage:true});
        }
        await view.getByRole('link',{name:'Rex Command'}).click();
        await view.getByRole('heading',{name:'Rex Command'}).waitFor();
        assert.equal(await view.locator('canvas').count(),0);
      }
    } finally { await view.close(); }
  }
  async function apply(action,expected) {
    await control.selectOption(action);
    await page.getByLabel('Justificativa ou evidência').fill('Evidência sintética '+action);
    await page.getByRole('button',{name:'Registrar ação'}).click();
    await state.filter({hasText:expected}).waitFor();
    assert.equal(await state.textContent(),expected);
    await inspectHQ(expected);
  }
  async function logout() {
    await page.getByRole('button',{name:'Sair'}).click();
    await page.getByRole('heading',{name:'Acesso institucional'}).waitFor();
  }
  try {
    await page.goto(base);
    await page.goto(base+'/headquarters');
    await page.getByRole('heading',{name:'Acesso institucional'}).waitFor();
    await capture('01-login');
    await login('analista','credencial-sintetica-incorreta');
    await capture('02-erro');
    await login('analista');
    await page.getByText('Nenhuma oferta registrada.',{exact:true}).waitFor();
    await capture('03-rex-vazio');
    if(process.env.BAI_HQ_PROFILE) await (await import('./hq-performance.mjs')).measureHQ(page,root);
    await openTasks();
    await page.getByText('Registrar oferta',{exact:true}).click();
    await page.getByLabel('Título').fill(title);
    await page.getByLabel('Fonte autorizada').fill('Fixture local de QA');
    await capture('04-registro');
    await page.getByRole('button',{name:'Registrar oferta e criar tarefa'}).click();
    await detail.waitFor();
    taskId = new URL(page.url()).searchParams.get('id');
    assert.ok(taskId);
    assert.equal(await state.textContent(),'Registrada');
    await inspectHQ('Registrada',true);
    await capture('05-tarefa');
    await (await import('./hq-validation.mjs')).verifyHQ({browser,base,password,title,root,change:()=>apply('analisar','Analisada')});
    await capture('06-analise');
    await apply('encaminhar','Em revisão');
    assert.equal(await control.count(),0);
    await logout();
    await login('revisor');
    await openOffer();
    await capture('07-revisao');
    await apply('devolver','Registrada');
    await logout();
    await login('analista');
    await openOffer();
    await apply('analisar','Analisada');
    await apply('encaminhar','Em revisão');
    await logout();
    await login('revisor');
    await openOffer();
    await apply('revisar','Aguardando aceite');
    assert.equal(await control.count(),0);
    await logout();
    await login('fundador');
    await openOffer();
    await capture('08-aceite');
    await apply('aprovar','Aprovada');
    assert.equal(await detail.locator('li').count(),8);
    await capture('09-historico');
    await page.getByRole('link',{name:'Rex Command'}).click();
    await page.getByRole('heading',{name:'Atividade operacional'}).waitFor();
    await capture('10-dashboard');
    await page.getByText(/Lia · L4 · Inteligência generativa validada/).waitFor();
    await page.getByRole('button',{name:'Criar piloto sintético'}).click();
    await page.getByRole('link',{name:'Lia · Na fila'}).waitFor();
    await page.getByRole('button',{name:'Processar próximo piloto'}).click();
    await page.getByRole('link',{name:'Lia · Proposta para revisão humana'}).waitFor();
    await page.getByRole('link',{name:'Headquarters'}).click();
    await page.getByRole('link',{name:'Lia · Proposta para revisão humana'}).waitFor();
    await page.getByRole('combobox',{name:'Nível',exact:true}).selectOption('9');
    await page.getByRole('button',{name:'Lia',exact:true}).click();
    await page.getByRole('status').filter({hasText:'L4 · Inteligência generativa validada'}).waitFor();
    await page.getByRole('link',{name:'Lia · Proposta para revisão humana'}).click();
    const pilotTitle='Oferta sintética · piloto de Lia';
    const pilotDetail=page.locator('section').filter({has:page.getByRole('heading',{name:pilotTitle,exact:true})});
    async function humanStep(action,expected){
      await pilotDetail.getByRole('combobox',{name:'Ação',exact:true}).selectOption(action);
      await pilotDetail.getByLabel('Justificativa ou evidência').fill('Conferência humana sintética: '+action);
      await pilotDetail.getByRole('button',{name:'Registrar ação'}).click();
      await pilotDetail.locator('small').filter({hasText:expected}).waitFor();
    }
    await humanStep('analisar','Analisada');
    await humanStep('encaminhar','Em revisão');
    await logout();await login('revisor');
    assert.equal(await page.getByRole('button',{name:'Processar próximo piloto'}).count(),0);
    await page.getByRole('link',{name:pilotTitle,exact:true}).click();
    await humanStep('revisar','Aguardando aceite');
    await logout();await login('fundador');
    await page.getByRole('link',{name:pilotTitle,exact:true}).click();
    await humanStep('aprovar','Aprovada');
    await page.getByRole('link',{name:'Headquarters'}).click();
    await page.getByRole('link',{name:'Lia · Oferta aceita pelo fundador'}).waitFor();
    await page.getByRole('link',{name:'Rex Command'}).click();
    await logout();
    assert.deepEqual(errors,[]);
    console.log('Edge: três papéis, oito eventos, devolução, aceite, 30 capturas; evidência em '+root);
    return taskId;
  } finally {
    await browser.close();
  }
}
