import {writeFileSync} from 'node:fs';
import {join} from 'node:path';

export async function traceHQ(page,root) {
  const cdp=await page.context().newCDPSession(page);
  const events=[];
  const names=new Set(['Display::DrawAndSwap','DrawFrame','FramePresented','Display::FrameDisplayed','SwapBuffers','DroppedFrame']);
  cdp.on('Tracing.dataCollected',({value})=>{
    for(const event of value){
      if(names.has(event.name)||event.name.startsWith('hqbench-'))events.push({name:event.name,ts:event.ts,ph:event.ph,pid:event.pid});
    }
  });
  await cdp.send('Tracing.start',{categories:'cc,benchmark,viz,blink.user_timing',transferMode:'ReportEvents'});
  const level=page.getByRole('combobox',{name:'Nível',exact:true});
  const mark=name=>page.evaluate(label=>performance.mark(label),'hqbench-'+name);
  const scenarios=[];
  async function run(name,action){
    await mark(name+'-start');
    const start=performance.now();
    await action();
    scenarios.push({name,ms:performance.now()-start});
    await mark(name+'-end');
  }
  try {
    for(const motion of ['no-preference','reduce']){
      await page.emulateMedia({reducedMotion:motion});
      await run('idle-'+motion,()=>new Promise(resolve=>setTimeout(resolve,1200)));
      await run('levels-'+motion,async()=>{
        for(let i=0;i<47;i++) await level.selectOption(String(i));
      });
      await run('camera-'+motion,async()=>{
        for(const name of ['Ampliar','Direita','Centralizar','Reduzir','Esquerda','Centralizar'])
          await page.getByRole('button',{name}).click();
      });
    }
    await run('resize',async()=>{
      for(const [width,height] of [[1366,768],[1920,1080],[1600,900]])await page.setViewportSize({width,height});
    });
    await run('refresh',async()=>{
      const before=await page.locator('time').getAttribute('datetime');
      await page.getByRole('button',{name:'Atualizar consulta'}).click();
      await page.waitForFunction(stamp=>document.querySelector('time')?.dateTime!==stamp,before);
    });
  } finally {
    const complete=new Promise(resolve=>cdp.once('Tracing.tracingComplete',resolve));
    await cdp.send('Tracing.end');await complete;await cdp.detach();
    writeFileSync(join(root,'hq-frames.json'),JSON.stringify({scenarios,events}));
  }
}
