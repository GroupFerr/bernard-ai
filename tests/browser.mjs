import assert from 'node:assert/strict';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
export async function browserCheck({base,password,root}){
 const {chromium}=await import(pathToFileURL(process.env.BAI_PLAYWRIGHT).href);
 const browser=await chromium.launch({channel:'msedge',headless:true});
 try{
  const page=await browser.newPage({reducedMotion:'reduce'});
  const login=async role=>{await page.goto(base);await page.getByLabel('Identificador').fill('teste_'+role);await page.getByLabel('Senha',{exact:true}).fill(password);await page.getByRole('button',{name:'Entrar'}).click();await page.getByRole('heading',{name:'Rex Command'}).waitFor();};
  const openTasks=async()=>{await page.getByRole('link',{name:'Ofertas e tarefas'}).focus();await page.keyboard.press('Enter');await page.getByRole('heading',{name:'Ofertas e tarefas'}).waitFor();};
  const selectOffer=async()=>{await openTasks();await page.getByRole('link',{name:'Oferta sintética pelo navegador'}).click();};
  const apply=async(action,expected)=>{await page.getByLabel('Ação',{exact:true}).selectOption(action);await page.getByLabel('Justificativa ou evidência').fill('Evidência sintética '+action);await page.getByRole('button',{name:'Registrar ação'}).click();await page.locator('section.panel small').getByText(expected,{exact:true}).or(page.locator('section.panel small').filter({hasText:expected})).first().waitFor();};
  const exit=async()=>{await page.getByRole('button',{name:'Sair'}).click();await page.getByRole('heading',{name:'Acesso institucional'}).waitFor();};
  await login('analista');await openTasks();await page.getByText('Registrar oferta',{exact:true}).click();
  await page.getByLabel('Título').fill('Oferta sintética pelo navegador');await page.getByLabel('Fonte autorizada').fill('Fixture local de QA');await page.getByRole('button',{name:'Registrar oferta e criar tarefa'}).click();
  await apply('analisar','Analisada');await apply('encaminhar','Em revisão');await exit();
  await login('revisor');await selectOffer();await apply('revisar','Aguardando aceite');await exit();
  await login('fundador');await selectOffer();await apply('aprovar','Aprovada');
  await page.getByRole('link',{name:'Rex Command'}).click();
  for(const [width,height] of [[1366,768],[1920,1080],[2560,1440]]){
   await page.setViewportSize({width,height});assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   await page.screenshot({path:join(root,'rex-'+width+'.png')});
  }
  console.log('Navegador Edge: 3 papéis, fluxo completo, teclado e 3 resoluções sem transbordamento horizontal.');
 }finally{await browser.close();}
}
