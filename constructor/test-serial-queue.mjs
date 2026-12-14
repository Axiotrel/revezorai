import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import vm from 'node:vm';
import {QUEUE_PAGE} from '../localworker/queue-page.mjs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

test('admissão concorrente, cancelamento, consolidação, ordem no executor e exclusão entre processos',async t=>{
  const source=fileURLToPath(new URL('../localworker/',import.meta.url));
  const root=await fs.mkdtemp(path.join(source,'.queue-test-'));
  t.after(async()=>{await fs.rm(root,{recursive:true,force:true,maxRetries:5,retryDelay:120});});
  for (const file of ['serial-queue.mjs','job-store.mjs','operational-memory.mjs','job-control.mjs','supervisor-review.mjs'])
    await fs.copyFile(path.join(source,file),path.join(root,file));
  const queue=await import(pathToFileURL(path.join(root,'serial-queue.mjs')).href);
  const store=await import(pathToFileURL(path.join(root,'job-store.mjs')).href);
  const control=await import(pathToFileURL(path.join(root,'job-control.mjs')).href);
  const chatA=randomUUID(),chatB=randomUUID();
  const request=(chat,task)=>({repoPath:root,git_root:root,thread_id:chat,mode:'read-only',task,
    queue:{id:randomUUID(),independence:'Cada unidade analisa um documento distinto e imutável.'}});
  const processCall=async(code,args=[])=>{
    const {stdout}=await promisify(execFile)(process.execPath,['--input-type=module','-e',code,...args],
      {cwd:root,windowsHide:true});
    return JSON.parse(stdout);
  };
  const submit=req=>processCall("import {enqueue} from './serial-queue.mjs';console.log(JSON.stringify(await enqueue(JSON.parse(process.argv[1]))))",[JSON.stringify(req)]);
  const a1Req=request(chatA,'A1');
  const [a1,b1,retry]=await Promise.all([submit(a1Req),submit(request(chatB,'B1')),submit(a1Req)]);
  assert.equal(a1.job_id,retry.job_id);
  await assert.rejects(queue.enqueue({...a1Req,task:'pedido diferente'}),/chave/);
  const a2=await queue.enqueue(request(chatA,'A2'));
  const a3=await queue.enqueue(request(chatA,'A3'));
  const unknown=request(chatA,'sem independência');delete unknown.queue.independence;
  await assert.rejects(queue.enqueue(unknown),/independência/);
  await assert.rejects(queue.enqueue({...unknown,queue:{...unknown.queue,after:[a1.job_id]}}),/aceite/);
  const initial=await queue.queueSnapshot();
  assert.equal(initial.waiting.length,4);
  await assert.rejects(queue.verifyReservation(a1.job_id,a1Req),/sem reserva exclusiva/);
  if(initial.waiting[0].id===b1.job_id) await queue.swapPending(b1.job_id,a1.job_id);
  await queue.swapPending(a2.job_id,b1.job_id);
  await assert.rejects(queue.swapPending(a1.job_id,a2.job_id),/Ordem/);
  class Element {
    children=[];
    append(child){this.children.push(child);}
    replaceChildren(){this.children=[];}
  }
  const nodes=Object.fromEntries(['home','active','waiting','feedback'].map(key=>[key,new Element()]));
  const browser=vm.createContext({
    URL,location:new URL('http://127.0.0.1/queue?token=fixture'),setInterval(){},
    document:{getElementById:id=>nodes[id],createElement:()=>new Element()},
    fetch:async(url,options)=>{
      if(options?.method==='POST'){
        await queue.swapPending(url.searchParams.get('job'),url.searchParams.get('neighbor'));
        return {ok:true};
      }
      return {ok:true,json:()=>queue.queueSnapshot()};
    }
  });
  await vm.runInContext(QUEUE_PAGE.split('<script>')[1].split('</script>')[0].replace('observe();setInterval(observe,5000);','observe();'),browser);
  assert.equal(nodes.waiting.children[0].children.at(-1).disabled,true,'A1 não pode ultrapassar A2');
  const earlier=nodes.waiting.children[2].children.at(-2);
  assert.equal(earlier.disabled,false);
  await earlier.onclick();
  assert.equal((await queue.queueSnapshot()).waiting[1].id,b1.job_id,'prioridade do painel chegou ao executor');
  await assert.rejects(control.cancelJob(a3.job_id,chatB),/outro chat/);
  await control.cancelJob(a3.job_id,chatA);
  const merged=request(chatA,'A3 e complemento');
  merged.queue.replaces=[a3.job_id];
  await queue.enqueue(merged);
  await assert.rejects(queue.enqueue({...merged,queue:{...merged.queue,id:randomUUID()}}),/consolidada/);
  const db=new DatabaseSync(path.join(root,'queue.sqlite'));
  const rank=id=>db.prepare('SELECT rank FROM entries WHERE id=?').get(id).rank;
  const update=db.prepare('UPDATE entries SET rank=? WHERE id=?');
  const firstRank=rank(a1.job_id),secondRank=rank(a2.job_id);
  update.run(firstRank,a2.job_id);update.run(secondRank,a1.job_id);
  await assert.rejects(queue.promoteNext(),/Ordem/);
  assert.equal(await store.activeJob(),null);
  update.run(secondRank,a2.job_id);update.run(firstRank,a1.job_id);db.close();
  // Runner desta fixture toma a reserva real e usa arquivo exclusivo como
  // testemunha independente de sobreposição; não há Ollama nem callbacks.
  await fs.writeFile(path.join(root,'worker-runner.mjs'),`
    import fs from 'node:fs/promises';
    import {verifyReservation} from './serial-queue.mjs';
    import path from 'node:path';
    import {getState,setState,jobDir,readJson} from './job-store.mjs';
    const id=process.argv[2];const request=await readJson(path.join(jobDir(id),'request.json'));
    await verifyReservation(id,request);
    const lock=await fs.open('fixture-active','wx');
    await setState(id,{...await getState(id),status:'RUNNING',pid:process.pid});
    await fs.appendFile('observed',id+'\\n');
    await new Promise(r=>setTimeout(r,120));await lock.close();await fs.unlink('fixture-active');
    await setState(id,{...await getState(id),status:request.task==='B1'?'FAILED':'COMPLETED'});
  `);
  const expected=(await queue.queueSnapshot()).waiting.map(item=>item.id);
  for(const id of expected){
    await Promise.all(Array.from({length:3},()=>processCall("import {promoteNext} from './serial-queue.mjs';await promoteNext();console.log('true')")));
    const until=Date.now()+10000;
    while(!store.TERMINAL.has((await store.getState(id)).status) && Date.now()<until)await new Promise(r=>setTimeout(r,50));
    assert.equal((await store.getState(id)).status,id===b1.job_id?'FAILED':'COMPLETED');
  }
  assert.deepEqual((await fs.readFile(path.join(root,'observed'),'utf8')).trim().split(/\s+/),expected);
  assert.deepEqual(await queue.queueSnapshot(),{active:null,waiting:[]});
});
