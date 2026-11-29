import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {once} from 'node:events';
import {requestModelProposal} from '../lib/pilot-context.ts';
import {localProvider} from '../lib/local-provider.ts';
test('transporte de teste em loopback aceita somente proposta delimitada do modelo configurado',async()=>{
  let mode='valid',count=0;
  const server=http.createServer(async(req,res)=>{
    count++;
    assert.equal(req.url,'/v1/chat/completions');
    let text='';for await(const chunk of req)text+=chunk;
    const body=JSON.parse(text);assert.equal(body.model,'fixture');assert.equal(body.stream,false);
    if(mode==='redirect'){res.writeHead(302,{location:'/other'});res.end();return;}
    if(mode==='large'){res.end('x'.repeat(17000));return;}
    res.end(JSON.stringify({model:mode==='other'?'wrong':'fixture',choices:[{message:{
      content:JSON.stringify(mode==='command'?{proposal:'Dados',execute:'write'}:{proposal:'Conferir evidência sintética.'})
    }}]}));
  });
  server.listen(0,'127.0.0.1');await once(server,'listening');
  try{
    const provider=localProvider(server.address().port,'fixture');
    const ask=()=>requestModelProposal(provider,'Sintético','Dados locais');
    assert.equal((await ask()).requiresHumanReview,true);
    for(mode of ['other','command','large','redirect']) await assert.rejects(ask());
    assert.equal(count,5);
    assert.throws(()=>localProvider(8080,'../outro'));
  }finally{server.closeAllConnections();await new Promise(resolve=>server.close(resolve));}
});
