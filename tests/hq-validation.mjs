import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFileSync} from 'node:fs';
import {floors} from '../lib/hq-floors.ts';

const divisions=['Commerce','Affiliates','Media','Studios','Digital','Labs','Capital','Academy','Marketing','Automation','Intelligence','Operations'];
const people=[
  ['Rex ∞',45,'Gerência geral','Diretoria','Presidência'],['Toni ∞',44,'Agenda','Diretoria','Rex'],
  ['Welington',16,'Consultoria comercial','Diretoria','Rex'],['Cleidy',40,'Apoio jurídico','Diretoria','Rex'],
  ['Richard Louid',20,'Direção de marketing','Marketing','Rex'],['Lia',9,'Pesquisadora de ofertas','Affiliates','Welington'],
  ['Caio',42,'Analista de conciliação','Capital','Rex'],['Íris',20,'Estrategista criativa','Marketing','Richard Louid'],
  ['Nilo',36,'Revisor independente','Operations','Rex'],['Ada',33,'Arquiteta de software','Digital','Rex'],
  ['Otávio',33,'Engenheiro de frontend','Digital','Ada'],['Bia',33,'Engenheira de backend','Digital','Ada'],
  ['Dante',38,'Arquiteto de segurança','Operations','Rex'],['Mara',36,'Engenheira de qualidade','Operations','Rex'],
  ['Eva',25,'Designer de produto','Digital','Richard Louid'],['Teo',24,'Designer de movimento','Studios','Richard Louid'],
  ['Luma',25,'Especialista em Pixel Art','Studios','Richard Louid']
];

export async function verifyHQ({browser,base,password,title,root,change}){
  const context=await browser.newContext({viewport:{width:1600,height:900}});
  const view=await context.newPage();
  const report={floors:[],divisions:[],people:[],checks:[]};
  const save=()=>writeFileSync(join(root,'hq-validation.json'),JSON.stringify(report,null,2));
  try {
    await view.goto(base);
    await view.getByLabel('Identificador').fill('teste_revisor');
    await view.getByLabel('Senha',{exact:true}).fill(password);
    await view.getByRole('button',{name:'Entrar'}).click();
    await view.getByRole('link',{name:'Headquarters'}).click();
    const row=view.getByRole('row').filter({has:view.getByRole('link',{name:title,exact:true})});
    const cell=state=>row.getByRole('cell',{name:state,exact:true});
    await cell('Registrada').waitFor();
    await change();
    assert.equal(await cell('Registrada').count(),1);
    await view.getByRole('button',{name:'Atualizar consulta'}).click();
    await cell('Analisada').waitFor();
    report.checks.push('Duas sessões independentes: Registrada antes da atualização manual e Analisada depois.');
    const level=view.getByRole('combobox',{name:'Nível',exact:true});
    const canvas=view.locator('canvas');
    await canvas.waitFor();
    await canvas.scrollIntoViewIfNeeded();
    for(let i=0;i<floors.length;i++){
      const box=await canvas.boundingBox();
      await view.mouse.click(box.x+36*box.width/640,box.y+(245-i*5)*box.height/276);
      await view.getByRole('heading',{name:(i?'Andar '+i:'Térreo')+' · '+floors[i],exact:true}).waitFor();
      assert.equal(await level.inputValue(),String(i));report.floors.push([i,floors[i]]);
    }
    const search=view.getByRole('searchbox');
    for(const name of divisions){
      await search.fill(name);
      await view.getByRole('heading',{name:'Resultados'}).locator('..').getByText(name,{exact:true}).waitFor();
      report.divisions.push(name);
    }
    for(const [name,floor,position,division,supervisor] of people){
      await search.fill(name);
      await view.getByRole('button',{name:name+' · '+floor,exact:true}).click();
      const info=await view.getByRole('status').filter({hasText:'Supervisão'}).innerText();
      assert.ok(info.includes([name,position,division,'Supervisão: '+supervisor].join(' · ')),info);
      assert.equal(await level.inputValue(),String(floor));
      report.people.push({name,floor,position,division,supervisor});
    }
    save();
    if(process.env.BAI_HQ_TRACE) await (await import('./hq-frames.mjs')).traceHQ(view,root);
    if(process.env.BAI_HQ_TRACE){
      const loss=await canvas.evaluate(async element=>{
        const gl=element.getContext('webgl2')||element.getContext('webgl');
        const extension=gl?.getExtension('WEBGL_lose_context');
        if(!extension)return {available:false};
        return new Promise(resolve=>{
          let lost=false;
          const timer=setTimeout(()=>resolve({available:true,lost,restored:false}),5000);
          element.addEventListener('webglcontextlost',()=>{lost=true;setTimeout(()=>extension.restoreContext(),250)},{once:true});
          element.addEventListener('webglcontextrestored',()=>{clearTimeout(timer);resolve({available:true,lost,restored:true})},{once:true});
          extension.loseContext();
        });
      });
      report.contextLoss=loss;save();
      await level.selectOption('9');await cell('Analisada').waitFor();
    }
    // Inject only a local graphics initialization failure in this synthetic page.
    await view.addInitScript(()=>{
      if(sessionStorage.getItem('qa-graphics')==='off'){
        HTMLCanvasElement.prototype.getContext=()=>null;
        Object.defineProperty(navigator,'gpu',{configurable:true,value:undefined});
      }
    });
    await view.evaluate(()=>sessionStorage.setItem('qa-graphics','off'));
    await view.reload();
    await view.getByText(/Vista gráfica indisponível/).waitFor({timeout:10000});
    await level.selectOption('9');
    await view.getByRole('button',{name:'Lia',exact:true}).click();
    await cell('Analisada').waitFor();
    await view.getByRole('link',{name:'Rex Command'}).click();
    await view.getByRole('heading',{name:'Rex Command'}).waitFor();
    await view.evaluate(()=>sessionStorage.removeItem('qa-graphics'));
    await view.reload();
    await view.getByRole('link',{name:'Headquarters'}).click();
    await canvas.waitFor();
    await cell('Analisada').waitFor();
    report.checks.push('Falha controlada de inicialização, diretório e fila disponíveis, retorno ao OS e nova montagem com canvas.');
  } finally {save();await context.close();}
}
