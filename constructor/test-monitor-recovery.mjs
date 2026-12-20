import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import net from 'node:net';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';

test('monitor isolado volta após kill e congelamento sem acionar jobs',async t=>{
  const base=await fs.realpath('localworker');
  const home=await fs.mkdtemp(path.join(base,'.monitor-recovery-'));
  const owned=new Set();
  t.after(async()=>{
    for(const pid of owned) {
      try { process.kill(pid,'SIGKILL'); } catch(e){if(e.code!=='ESRCH')throw e;}
    }
    assert.equal(path.dirname(await fs.realpath(home)),base);
    await fs.rm(home,{recursive:true,force:true,maxRetries:8});
  });
  for(const file of await fs.readdir('src/localworker')) {
    if(file.endsWith('.mjs')||file==='config.json'||file==='governance.lock.json')
      await fs.copyFile(path.join('src/localworker',file),path.join(home,file));
  }
  const socket=net.createServer();
  await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));
  const port=socket.address().port;
  await new Promise(resolve=>socket.close(resolve));
  await fs.writeFile(path.join(home,'watchdog.mjs'),'// Nenhuma alteração no perfil real.');
  const monitor=path.join(home,'monitor.mjs');
  const source=await fs.readFile(monitor,'utf8');
  await fs.writeFile(monitor,source.replace('= 49767;', '= '+port+';').replace('= 49768;', '= '+port+';')
    .replace('if (url.pathname === "/health")',`
      if (url.pathname==="/freeze") {
        res.end("ok",()=>Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,25000));
        return;
      }
      if (url.pathname === "/health")`));
  const {ensureMonitor}=await import(pathToFileURL(monitor).href);
  const start=async()=>{
    const current=await ensureMonitor();
    owned.add(current.pid);
    assert.equal(current.port,port);
    return current;
  };
  const first=await start();
  process.kill(first.pid,'SIGKILL');
  owned.delete(first.pid);
  await sleep(300);
  const second=await start();
  assert.notEqual(first.pid,second.pid);
  if(process.platform==='win32'){
    const r=await fetch('http://127.0.0.1:'+port+'/freeze?token='+second.token,{signal:AbortSignal.timeout(2000)});
    assert.equal(await r.text(),'ok');
    const third=await start();
    assert.notEqual(second.pid,third.pid);
    assert.equal((await start()).pid,third.pid);
    owned.delete(second.pid);
  }
});
