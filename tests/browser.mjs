import assert from 'node:assert/strict';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const desktops = [[1920,1080], [1600,900], [1366,768]];
const title = 'Oferta sintética pelo navegador';

export async function browserCheck({base, password, root}) {
  const {chromium} = await import(pathToFileURL(process.env.BAI_PLAYWRIGHT).href);
  const browser = await chromium.launch({channel:'msedge', headless:true});
  const page = await browser.newPage({reducedMotion:'reduce'});
  const errors = [];
  page.on('response', response => {
    if (response.status() >= 400) console.warn('Edge HTTP', response.status(), new URL(response.url()).pathname);
  });
  page.on('pageerror', error => errors.push(error.message));
  const control = page.getByRole('combobox', {name:'Ação', exact:true});
  const detail = page.locator('section').filter({has:page.getByRole('heading',{name:title,exact:true})});
  const state = detail.locator('small');
  let taskId;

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
  async function login(role, credential=password) {
    await page.goto(base);
    await page.getByLabel('Identificador').fill('teste_'+role);
    await page.getByLabel('Senha',{exact:true}).fill(credential);
    await page.getByRole('button',{name:'Entrar'}).click();
    if (credential===password) await page.getByRole('heading',{name:'Rex Command'}).waitFor();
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
  async function apply(action,expected) {
    await control.selectOption(action);
    await page.getByLabel('Justificativa ou evidência').fill('Evidência sintética '+action);
    await page.getByRole('button',{name:'Registrar ação'}).click();
    await state.filter({hasText:expected}).waitFor();
    assert.equal(await state.textContent(),expected);
  }
  async function logout() {
    await page.getByRole('button',{name:'Sair'}).click();
    await page.getByRole('heading',{name:'Acesso institucional'}).waitFor();
  }
  try {
    await page.goto(base);
    await capture('01-login');
    await login('analista','credencial-sintetica-incorreta');
    await capture('02-erro');
    await login('analista');
    await page.getByText('Nenhuma oferta registrada.',{exact:true}).waitFor();
    await capture('03-rex-vazio');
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
    await capture('05-tarefa');
    await apply('analisar','Analisada');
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
    await logout();
    assert.deepEqual(errors,[]);
    console.log('Edge: três papéis, oito eventos, devolução, aceite, 30 capturas; evidência em '+root);
    return taskId;
  } finally {
    await browser.close();
  }
}
