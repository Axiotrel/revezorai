// Teste opt-in local. Nunca encerrar nem reiniciar o serviço de uso.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';

test('Ollama instalado reinicia duas vezes em porta privada, sem inferência', {
  skip:process.platform!=='win32'||process.env.LOCAL_TEST_OLLAMA_RESTART!=='1'
},async t=>{
  const base=await fs.realpath('localworker');
  const home=await fs.mkdtemp(path.join(base,'.ollama-test-'));
  t.after(async()=>{
    assert.equal(path.dirname(await fs.realpath(home)),base);
    await fs.rm(home,{recursive:true,force:true,maxRetries:5});
  });
  for(const file of await fs.readdir('src/localworker')) {
    if(file.endsWith('.mjs')||file==='governance.lock.json')
      await fs.copyFile(path.join('src/localworker',file),path.join(home,file));
  }
  const models=path.join(home,'empty-models');
  await fs.mkdir(models);
  process.env.OLLAMA_MODELS=models;
  process.env.OLLAMA_NO_CLOUD="1";
  const {recoverLocalOllama}=await import(pathToFileURL(path.join(home,'worker-core.mjs')).href);
  const socket=net.createServer();
  await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));
  const port=socket.address().port;
  await new Promise(resolve=>socket.close(resolve));
  const url='http://127.0.0.1:'+port;
  const pids=new Set();
  const event=e=>{t.diagnostic(JSON.stringify(e));if(e.phase==='ollama_start')pids.add(e.pid)};
  assert.equal(await recoverLocalOllama(url,Infinity,event),false);
  for(let i=1;i<=3;i++){
    try {
      assert.equal(await recoverLocalOllama(url,Date.now()+130000,event,port),true);
      assert.equal(pids.size,i);
      const {version}=await (await fetch(url+'/api/version',{signal:AbortSignal.timeout(2000)})).json();
      assert.ok(version);
      t.diagnostic('Ollama '+version+', ciclo '+i);
      assert.equal(await recoverLocalOllama(url,Date.now()+10000,event,port),true);
      assert.equal(pids.size,i);
    } finally {
      const pid=[...pids][i-1];
      if(pid){
        try { process.kill(pid,'SIGKILL'); } catch(e){ if(e.code!=='ESRCH') throw e; }
        await sleep(500);
      }
    }
  }
});
