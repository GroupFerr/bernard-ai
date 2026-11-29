import {writeFileSync,renameSync} from 'node:fs';
import {join} from 'node:path';
import assert from 'node:assert/strict';

export async function measureHQ(page, root) {
  const cdp = await page.context().newCDPSession(page);
  const browser = await page.context().browser().newBrowserCDPSession();
  await cdp.send('Performance.enable');
  const {gpu} = await browser.send('SystemInfo.getInfo');
  const record = {edge:page.context().browser().version(),viewport:page.viewportSize(),gpu:gpu.devices.map(d=>d.deviceString),samples:[],cycles:[]};
  const path=join(root,'hq-performance.json');
  const save=()=>{writeFileSync(path+".tmp",JSON.stringify(record,null,2),{flush:true});renameSync(path+".tmp",path);};
  const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  async function sample(cycle,phase) {
    const {metrics}=await cdp.send('Performance.getMetrics');
    const m=Object.fromEntries(metrics.map(v=>[v.name,v.value]));
    const dom=await cdp.send('Memory.getDOMCounters');
    const {processInfo}=await browser.send('SystemInfo.getProcessInfo');
    record.samples.push({cycle,phase,t:performance.now(),heap:m.JSHeapUsedSize,reserved:m.JSHeapTotalSize,mainTaskSeconds:m.TaskDuration,dom,canvas:await page.locator('canvas').count(),processes:processInfo.map(p=>({id:p.id,type:p.type,cpuSeconds:p.cpuTime}))});
    save();
  }
  try {
    for(let cycle=0;cycle<=(process.env.BAI_HQ_EXTENDED?15:5);cycle++){
      await wait(1500);
      await sample(cycle,'OS');
      const start=performance.now();
      await page.getByRole('link',{name:'Headquarters'}).click();
      await page.locator('canvas').waitFor();
      const mountMs=performance.now()-start;
      assert.equal(await page.locator('canvas').count(),1);
      await sample(cycle,'montada');
      await wait(1200);
      await sample(cycle,'repouso');
      await page.evaluate(()=>{
        const frames=[];
        let previous=performance.now(),id;
        const tick=t=>{frames.push(t-previous);previous=t;id=requestAnimationFrame(tick)};
        id=requestAnimationFrame(tick);
        window.finishFrames=()=>{cancelAnimationFrame(id);delete window.finishFrames;return frames};
      });
      const level=page.getByRole('combobox',{name:'Nível',exact:true});
      const navigation=performance.now();
      for(let n=0;n<47;n++){
        await level.selectOption(String(n));
        await page.getByRole('heading',{name:new RegExp(n===0?'^Térreo':'^Andar '+n+' ·')}).waitFor();
        if(n%10===0)await sample(cycle,'andar-'+n);
      }
      await level.selectOption('9');
      await page.getByRole('button',{name:'Lia',exact:true}).click();
      for(const name of ['Ampliar','Direita','Centralizar'])await page.getByRole('button',{name}).click();
      const frames=await page.evaluate(()=>window.finishFrames());
      record.cycles.push({cycle,mountMs,navigationMs:performance.now()-navigation,frames});
      await sample(cycle,'percurso');
      await page.getByRole('link',{name:'Rex Command'}).click();
      await page.getByRole('heading',{name:'Rex Command'}).waitFor();
      assert.equal(await page.locator('canvas').count(),0);
      await sample(cycle,'saida');
      await wait(2000);
      await sample(cycle,'estabilizada');
      await cdp.send('HeapProfiler.collectGarbage');
      await sample(cycle,'GC-diagnostico');
      if(process.env.BAI_HQ_EXTENDED){
        const counts={};
        for(const name of ['HTMLCanvasElement','WebGLRenderingContext','WebGL2RenderingContext']){
          const group='hq-census';
          try {
            const {result}=await cdp.send('Runtime.evaluate',{expression:name+'.prototype',objectGroup:group});
            const {objects}=await cdp.send('Runtime.queryObjects',{prototypeObjectId:result.objectId,objectGroup:group});
            const {result:count}=await cdp.send('Runtime.callFunctionOn',{objectId:objects.objectId,functionDeclaration:'function(){ return this.length; }',returnByValue:true});
            counts[name]=count.value;
          } finally {await cdp.send('Runtime.releaseObjectGroup',{objectGroup:group});}
        }
        record.cycles.at(-1).liveAfterGC=counts;save();
      }
    }
  } finally {save();await cdp.detach();await browser.detach();}
}
