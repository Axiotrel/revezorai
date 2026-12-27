import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

const exec = promisify(execFile);

async function withChats(check) {
  const base = path.resolve('constructor/audit-private');
  await fs.mkdir(base,{recursive:true});
  const home = await fs.mkdtemp(path.join(base,'multichat-'));
  const source = path.resolve('src/localworker');
  const db = name => new DatabaseSync(path.join(home,name));
  try {
    for (const file of ['config.json','delivery.mjs','receipts.mjs','job-store.mjs','job-control.mjs','supervisor-review.mjs',
      'disk-health.mjs','watchdog.mjs','mcp-config.mjs','monitor.mjs','monitor-page.mjs','queue-page.mjs','serial-queue.mjs']) {
      await fs.copyFile(path.join(source,file),path.join(home,file));
    }
    const lease = {schema:1,bootId:'boot',desktopInstance:'desktop'};
    const url = pathToFileURL(path.join(source,'continuity.mjs')).href;
    await fs.writeFile(path.join(home,'continuity.mjs'),`
      export * from ${JSON.stringify(url)};
      import { DatabaseSync } from 'node:sqlite';
      import fs from 'node:fs';
      import path from 'node:path';
      export async function observeContinuityU6C(){return ${JSON.stringify(lease)};}
      export async function activateQueuedThread(thread){
        const home = process.env.LOCAL_CODEX_HOME;
        fs.appendFileSync(path.join(home,'activations'),thread+'\\n');
        const db = new DatabaseSync(path.join(home,'queue_1.sqlite'));
        db.prepare('DELETE FROM queued_items WHERE thread_id=?').run(thread);
        db.close();
      }
    `);
    await fs.writeFile(path.join(home,'cli.mjs'),`
      import fs from 'node:fs';
      import path from 'node:path';
      import {randomUUID} from 'node:crypto';
      import { DatabaseSync } from 'node:sqlite';
      const args=process.argv.slice(2), thread=args[args.indexOf('--thread')+1];
      const home=process.env.LOCAL_CODEX_HOME, queueId=randomUUID();
      if (args[0]!=='queue') process.exit(3);
      const repo=args[args.indexOf('-C')+1], resume=args.includes('--resume');
      if (path.basename(repo)==='legado' && resume) {
        console.error("error: unexpected argument '--resume' found"); process.exit(2);
      }
      const message=args[args.indexOf('--message')+1];
      fs.appendFileSync(path.join(home,'sends'),JSON.stringify({thread,repo,resume,message,cwd:process.cwd()})+'\\n');
      const db=new DatabaseSync(path.join(home,'queue_1.sqlite'));
      db.exec('PRAGMA busy_timeout=5000');
      db.prepare('INSERT INTO queued_items VALUES(?,?,?)').run(queueId,thread,JSON.stringify({clientId:randomUUID()}));
      db.close();
      if (path.basename(repo)==='segundo') console.error('Warning: message was queued, but could not resume thread '+thread);
      console.log('Queued message '+queueId+' for thread '+thread+'.');
    `);
    await fs.writeFile(path.join(home,'restore.mjs'),`
      import {restoreQueuedCallback} from './delivery.mjs';
      import {pendingReceipts} from './receipts.mjs';
      const pending=pendingReceipts(process.env.LOCAL_CODEX_HOME);
      for (const id of process.argv.slice(2)) await restoreQueuedCallback(id,pending);
    `);
    await fs.writeFile(path.join(home,'reconcile.mjs'),`
      import {reconcileJob} from './watchdog.mjs';
      import {pendingReceipts} from './receipts.mjs';
      const pending=pendingReceipts(process.env.LOCAL_CODEX_HOME);
      for (const id of process.argv.slice(2)) await reconcileJob(id,pending);
    `);
    const state=db('state_5.sqlite'), history=db('thread_history_1.sqlite'), queue=db('queue_1.sqlite');
    const jobs=[];
    try {
      state.exec('CREATE TABLE threads(id TEXT,cwd TEXT,archived INTEGER)');
      history.exec('CREATE TABLE thread_turns(thread_id TEXT,turn_id TEXT,status TEXT,error_json TEXT,started_at INTEGER,rollout_ordinal INTEGER)');
      queue.exec('CREATE TABLE queued_items(id TEXT PRIMARY KEY,thread_id TEXT,payload_json TEXT)');
      for (const name of ['primeiro','segundo','legado']) {
        const repo=path.join(home,name), thread=randomUUID(), id=randomUUID(), turn=randomUUID();
        const dir=path.join(home,'jobs',id);
        await fs.mkdir(repo);
        await fs.mkdir(dir,{recursive:true});
        state.prepare('INSERT INTO threads VALUES(?,?,0)').run(thread,repo);
        history.prepare("INSERT INTO thread_turns VALUES(?,?,'completed',NULL,1,1)").run(thread,turn);
        const request={repoPath:repo,thread_id:thread,continuity:{...lease,originTurnId:turn}};
        for (const [file,record] of Object.entries({'request.json':request,'state.json':{job_id:id,status:'COMPLETED'},'delivery.json':{status:'PENDING'}})) {
          await fs.writeFile(path.join(dir,file),JSON.stringify(record));
        }
        jobs.push({id,repo,thread,dir});
      }
    } finally { state.close(); history.close(); queue.close(); }
    const env={...process.env,LOCAL_CODEX_CMD:process.execPath,LOCAL_CODEX_HOME:home,LOCAL_DISABLE_NOTIFY:'1',
      LOCAL_CODEX_PREARGS_JSON:JSON.stringify([path.join(home,'cli.mjs')])};
    const run=(file,...args)=>exec(process.execPath,[path.join(home,file),...args],{env,windowsHide:true,timeout:20000});
    const lines=async file=>(await fs.readFile(path.join(home,file),'utf8')).trim().split('\n');
    const review=await import(pathToFileURL(path.join(home,'supervisor-review.mjs')).href);
    await check({home,db,jobs,run,lines,review});
  } finally {
    if (path.dirname(await fs.realpath(home))!==await fs.realpath(base)) throw Error('Diretório de teste divergente.');
    await fs.rm(home,{recursive:true,force:true});
  }
}

test('cada conclusão retoma o próprio chat, inclusive quando o daemon deixa a mensagem na fila', () =>
  withChats(async ({home,db,jobs,run,lines})=>{
    await Promise.all(jobs.map(job=>run('delivery.mjs',job.id)));
    const sends=(await lines('sends')).map(line=>JSON.parse(line));
    assert.equal(sends.length,jobs.length);
    for(const [index,job] of jobs.entries()) {
      const send=sends.find(row=>row.thread===job.thread);
      assert.equal(send.repo,job.repo);
      assert.equal(send.cwd,job.repo);
      assert.equal(send.resume,index!==2);
      assert.ok(send.message.includes(job.id));
      const receipt=JSON.parse(await fs.readFile(path.join(job.dir,'delivery.json'),'utf8'));
      assert.equal(receipt.status,'QUEUED_TO_CHAT');
      assert.equal(receipt.resume,['REQUESTED','UNAVAILABLE','UNSUPPORTED'][index]);
    }
    const updated=db('thread_history_1.sqlite');
    updated.prepare("UPDATE thread_turns SET status='interrupted' WHERE thread_id=?").run(jobs[2].thread);
    updated.close();
    // Recibo aceito pela versão antiga também usa a fila existente.
    const firstReceipt=path.join(jobs[0].dir,'delivery.json');
    const original=JSON.parse(await fs.readFile(firstReceipt,'utf8'));
    delete original.resume;
    await fs.writeFile(firstReceipt,JSON.stringify(original));
    const ids=jobs.map(job=>job.id);
    // Um recibo de outro chat não autoriza ativar o primeiro, mesmo com ambos pendentes.
    const second=JSON.parse(await fs.readFile(path.join(jobs[1].dir,'delivery.json'),'utf8'));
    await fs.writeFile(firstReceipt,JSON.stringify({...original,acknowledgement:second.acknowledgement}));
    await run('restore.mjs',ids[0]);
    await assert.rejects(fs.stat(path.join(home,'activations')),{code:'ENOENT'});
    await fs.writeFile(firstReceipt,JSON.stringify(original));
    await Promise.all([run('restore.mjs',...ids),run('restore.mjs',...ids)]);
    await run('restore.mjs',...ids);
    await Promise.all(ids.map(id=>run('delivery.mjs',id)));
    assert.deepEqual(await lines('activations'),jobs.slice(0,2).map(job=>job.thread));
    assert.equal((await lines('sends')).length,3);
    const paused=JSON.parse(await fs.readFile(path.join(jobs[2].dir,'delivery.json'),'utf8'));
    assert.equal(paused.activation.reason,'ORIGIN_TURN_STOPPED');
  }));

const delivery=async job=>JSON.parse(await fs.readFile(path.join(job.dir,'delivery.json'),'utf8'));
async function grade(review,job,score) {
  const {review:r}=await review.issueReviewReceiptQ8S(job.id);
  const input={job_id:job.id,receipt_id:r.receipt_id,receipt_token:r.receipt_token,expected_revision:0,
    reviewer_thread_id:job.thread,review_complete:true,score,reason:'Avaliação de fixture isolada.'};
  assert.equal((await review.recordReviewQ8S(input)).idempotent,false);
  assert.equal((await review.recordReviewQ8S(input)).idempotent,true);
}

test('três projetos com turno ativo, revisões antes do fim e recuperação concorrente sem callback pago',()=>
  withChats(async ({home,db,jobs,run,lines,review})=>{
    const turns=db('thread_history_1.sqlite');
    try {
      turns.exec("UPDATE thread_turns SET status='inProgress'");
      await fs.writeFile(path.join(jobs[1].dir,'state.json'),JSON.stringify({job_id:jobs[1].id,status:'FAILED'}));
      for(const job of jobs) await fs.writeFile(path.join(job.dir,job===jobs[1]?'error.txt':'result.md'),'Resultado '+job.id);
      const ids=jobs.map(job=>job.id);
      await Promise.all(jobs.map(job=>run('delivery.mjs',job.id)));
      await run('reconcile.mjs',...ids);
      for(const job of jobs) {
        const receipt=await delivery(job);
        assert.equal(receipt.status,'WAITING_ORIGIN_TURN');
        assert.equal(receipt.not_sent,true);
      }
      await assert.rejects(fs.stat(path.join(home,'sends')),{code:'ENOENT'});
      await Promise.all([grade(review,jobs[0],10),grade(review,jobs[1],0),grade(review,jobs[2],5)]);
      turns.exec("UPDATE thread_turns SET status='completed'");
      await Promise.all([run('reconcile.mjs',...ids),run('reconcile.mjs',...ids.toReversed())]);
      await run('reconcile.mjs',...ids);
      for (const job of jobs) {
        const receipt=await delivery(job);
        assert.equal(receipt.status,'SUPPRESSED_REVIEWED');
        assert.equal(receipt.revision,1);
        assert.equal(receipt.not_sent,true);
        assert.equal(receipt.receipt_id,(await review.reviewSnapshotQ8S(job.id)).receipt_id);
        assert.ok(!JSON.stringify(receipt).includes('token'));
      }
      await assert.rejects(fs.stat(path.join(home,'sends')),{code:'ENOENT'});
      await assert.rejects(fs.stat(path.join(home,'activations')),{code:'ENOENT'});

      // Mesmo destino, pedidos novos. Um recibo sem avaliação continua pendente.
      turns.exec("UPDATE thread_turns SET status='inProgress'");
      const fresh=[];
      for (const job of jobs) {
        const id=randomUUID(),dir=path.join(home,'jobs',id);
        await fs.mkdir(dir);
        await fs.copyFile(path.join(job.dir,'request.json'),path.join(dir,'request.json'));
        await fs.writeFile(path.join(dir,'state.json'),JSON.stringify({job_id:id,status:'COMPLETED'}));
        await fs.writeFile(path.join(dir,'delivery.json'),'{"status":"PENDING"}');
        fresh.push({...job,id,dir});
      }
      const next=fresh.map(j=>j.id);
      await run('reconcile.mjs',...next);
      await review.issueReviewReceiptQ8S(next[0]);
      await grade(review,fresh[1],8);
      turns.prepare("UPDATE thread_turns SET status='completed' WHERE thread_id<>?").run(jobs[2].thread);
      await run('reconcile.mjs',...next);
      assert.equal((await delivery(fresh[1])).status,'SUPPRESSED_REVIEWED');
      assert.equal((await delivery(fresh[2])).status,'WAITING_ORIGIN_TURN');
      assert.equal((await lines('sends')).length,1);
      turns.exec("UPDATE thread_turns SET status='completed'");
      await Promise.all([run('reconcile.mjs',...next),run('reconcile.mjs',...next)]);
      await run('reconcile.mjs',...ids,...next);
      const sends=(await lines('sends')).map(line=>JSON.parse(line));
      assert.deepEqual(sends.map(s=>s.thread),[jobs[0].thread,jobs[2].thread]);
      for (const index of [0,2]) {
        const sent=sends.find(s=>s.thread===fresh[index].thread);
        assert.equal(sent.repo,fresh[index].repo);
        assert.ok(sent.message.includes(fresh[index].id));
      }
      assert.deepEqual((await lines('activations')).sort(),[jobs[0].thread,jobs[2].thread].sort());
    } finally {turns.close();}
  }));

test('recibos aceitos antes da atualização não ativam chats já revisados nem apagam a fila',()=>
  withChats(async ({db,jobs,run,lines,review})=>{
    const ids=jobs.map(j=>j.id);
    await Promise.all(jobs.map(job=>run('delivery.mjs',job.id)));
    await grade(review,jobs[0],7);
    await grade(review,jobs[2],0);
    await Promise.all([run('reconcile.mjs',...ids),run('restore.mjs',...ids)]);
    await run('reconcile.mjs',...ids);
    assert.deepEqual(await lines('activations'),[jobs[1].thread]);
    assert.equal((await lines('sends')).length,3);
    const queue=db('queue_1.sqlite');
    try {
      for (const job of [jobs[0],jobs[2]]) {
        const receipt=await delivery(job);
        assert.equal(receipt.status,'QUEUED_TO_CHAT');
        assert.equal(receipt.activation.status,'SUPPRESSED_REVIEWED');
        assert.equal(queue.prepare('SELECT thread_id FROM queued_items WHERE id=?').get(receipt.activation.queueId).thread_id,job.thread);
      }
    } finally {queue.close();}
  }));
