// RevezorAÍ · https://github.com/Axiotrel/revezorai · MPL-2.0
// https://mozilla.org/MPL/2.0/ · RCF § Prevenção local de falta de espaço.
import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs/promises';
import path from 'node:path';
import { checkDisk, diskSnapshot, inspectGrype } from '../src/localworker/disk-health.mjs';

const GiB = 2 ** 30;
const day = 86400000;
const start = new Date(2026, 11, 27, 10).getTime();

/** Toda gravação fica na pasta de ensaio. Saldo e reserva independem da máquina de teste. */
async function fixture(t) {
  const base = await fs.realpath('constructor');
  const root = await fs.mkdtemp(path.join(base,'.disk-test-'));
  t.after(async () => {
    assert.equal(path.dirname(await fs.realpath(root)),base);
    await fs.rm(root,{recursive:true,force:true,maxRetries:3});
  });
  const state = path.join(root,'disk-health.json');
  const local = path.join(root,'local');
  await fs.mkdir(local);
  const events = { reads:0, calls:0, free:14*GiB };
  const opts = { root,local,now:start,
    space:async () => { events.reads++; return {free:events.free,total:100*GiB}; },
    details:async () => { events.calls++; return {used:80*GiB, reserved:100*GiB-events.free-80*GiB}; } };
  return {root,local,state,events,opts,read:async()=>JSON.parse(await fs.readFile(state,'utf8')).samples};
}

test('uma coleta diária concorrente, sem trabalho pesado ou gravação nas repetições', async t => {
  const {opts,events,read,state} = await fixture(t);
  const results = await Promise.all(Array.from({length:12},()=>checkDisk(opts)));
  assert.equal(results.filter(x=>x==='daily').length,1);
  assert.ok(results.every(x=>['daily','busy','skipped'].includes(x)));
  assert.equal(events.calls,1);
  const before = await fs.stat(state);
  for (let i=0;i<20;i++) assert.equal(await checkDisk(opts),'skipped');
  assert.equal((await fs.stat(state)).mtimeMs,before.mtimeMs);
  assert.equal(events.calls,1);
  assert.equal(events.reads,32);
  assert.equal(await checkDisk({...opts,now:start+14*3600000}),'daily');
  assert.equal((await read()).length,2);
});

test('queda cumulativa, recuperação, limites de alerta, saldo ao vivo e reserva', async t => {
  const {opts,events,root} = await fixture(t);
  await fs.writeFile(path.join(root,'history-cleanup.json'),JSON.stringify({
    checked_at:new Date(start).toISOString(),retained_delivered_bytes:1234}));
  await checkDisk(opts);
  events.free -= GiB;
  assert.equal(await checkDisk({...opts,now:start+1}),'skipped');
  events.free -= GiB;
  assert.equal(await checkDisk({...opts,now:start+2}),'pressure');
  events.free = GiB;
  assert.equal(await checkDisk({...opts,now:start+3}),'skipped');
  const live = await diskSnapshot({...opts,now:start+4});
  assert.equal(live.level,'critical');
  assert.equal(live.free,GiB);
  assert.equal(live.freeDelta,-2*GiB);
  assert.equal(live.reservedDelta,2*GiB);
  assert.equal(live.usedDelta,0);
  assert.equal(live.jobs,1234);
  assert.equal(await checkDisk({...opts,now:start+1800002}),'pressure');
  events.free = 2*GiB;
  assert.equal((await diskSnapshot(opts)).level,'low');
  events.free = 8*GiB;
  assert.equal((await diskSnapshot(opts)).level,'ok');
  assert.equal(await checkDisk({...opts,now:start+3600002}),'recovery');
  events.free--;
  assert.equal(await checkDisk({...opts,now:start+5400002}),'pressure');
  assert.equal((await diskSnapshot({...opts,now:start+day})).outdated,true);
});

test('Grype separa versão e temporários sem ler bases, seguir junções ou divulgar caminhos', async t => {
  const {opts,local,state} = await fixture(t);
  assert.equal((await inspectGrype(local,start)).status,'absent');
  const repos = path.join(local,'trunk','repos');
  const db = path.join(repos,'a'.repeat(32),'results','grype','grype','db');
  for (const [name,size,age] of [['6',7,2*day],['grype-db-download42',9,day],
    ['grype-db-download43',11,day-5000],['outro',99,5*day]]) {
    const f=path.join(db,name,'vulnerability.db');
    await fs.mkdir(path.dirname(f),{recursive:true});
    await fs.writeFile(f,Buffer.alloc(size));
    await fs.utimes(f,new Date(start-age),new Date(start-age));
  }
  assert.deepEqual(await inspectGrype(local,start),{status:'ok',installed:7,downloads:20,count:2,stale:1,staleBytes:9});
  await fs.symlink(path.join(repos,'a'.repeat(32)),path.join(repos,'b'.repeat(32)),'junction');
  await checkDisk(opts);
  const {grype} = await diskSnapshot(opts);
  assert.equal(grype.status,'partial');
  assert.equal(grype.downloads,20);
  assert.equal((await fs.stat(path.join(db,'grype-db-download42','vulnerability.db'))).size,9);
  assert.ok(!(await fs.readFile(state,'utf8')).includes('a'.repeat(32)));
});

test('limpeza dos downloads mantém a leitura da base e distingue uma versão incompleta', async t => {
  const {local} = await fixture(t);
  const db = path.join(local,'trunk','repos','c'.repeat(32),'results','grype','grype','db');
  const installed = path.join(db,'6','vulnerability.db');
  const pending = path.join(db,'grype-db-download10','vulnerability.db');
  await fs.mkdir(path.dirname(installed),{recursive:true});
  await fs.mkdir(path.dirname(pending));
  await fs.writeFile(installed,'base');
  await fs.writeFile(pending,'temp');
  assert.equal((await inspectGrype(local,start)).downloads,4);
  await fs.unlink(pending);
  assert.deepEqual(await inspectGrype(local,start),
    {status:'ok',installed:4,downloads:0,count:0,stale:0,staleBytes:0});
  await fs.unlink(installed);
  assert.equal((await inspectGrype(local,start)).status,'partial');
});

test('estado limitado e recuperável, lock órfão, erros e falta de espaço',async t=>{
  const {root,opts,read,state,events} = await fixture(t);
  const fail=async()=>{throw new Error('falha simulada');};
  await fs.writeFile(state,'{');
  const lock = new DatabaseSync(path.join(root,'disk-health.lock.sqlite'));
  lock.exec('BEGIN IMMEDIATE');
  try { assert.equal(await checkDisk(opts),'busy'); }
  finally { lock.close(); } // interromper sem COMMIT nem remoção de arquivo
  assert.equal(await checkDisk({...opts,details:fail}),'daily');
  assert.equal((await diskSnapshot(opts)).reserved,null);
  assert.equal(await checkDisk({...opts,space:fail}),'unavailable');
  assert.equal((await diskSnapshot({...opts,space:fail})).free,null);
  events.free=0;
  for(let i=1;i<36;i++) assert.equal(await checkDisk({...opts,now:start+i*day}),'daily');
  assert.equal((await read()).length,32);
  assert.equal(events.calls,0);
  assert.equal((await diskSnapshot(opts)).level,'critical');
  await fs.rename(state,path.join(root,'saved'));
  await fs.mkdir(state);
  assert.equal(await checkDisk(opts),'unavailable');
  assert.equal((await diskSnapshot(opts)).level,'critical');
});

test('distribuição e configuração preservam verificação de segurança e gatilhos',async()=>{
  for(const name of ['localworker/install.ps1','localworker/update-installed.ps1','supervisor/install.ps1']){
    const body=await fs.readFile('src/'+name,'utf8');
    assert.match(body,/'disk-health.mts','disk-health.mjs'/);
  }
  for(const file of ['server','watchdog']){
    const body=await fs.readFile('src/localworker/'+file+'.mjs','utf8');
    assert.match(body,/(void|await) checkDisk\(\)/);
  }
  const config=await fs.readFile('.trunk/trunk.yaml','utf8');
  assert.match(config,/name: grype\s+commands:\s+- name: fs-vuln\s+max_concurrency: 1\s/);
  assert.match(config,/enabled:[\s\S]+- grype@/);
});
