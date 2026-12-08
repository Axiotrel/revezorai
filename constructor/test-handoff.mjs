import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

test('recibo MCP e mensagem final Stop no mesmo job, chat e turno', async t => {
  const source = fileURLToPath(new URL('../localworker/', import.meta.url));
  const root = await fs.mkdtemp(path.join(source,'.repasse-'));
  let descriptor;
  t.after(async () => {
    if (descriptor) await fetch('http://127.0.0.1:'+descriptor.port+'/shutdown?token='+descriptor.token,{method:'POST'});
    assert.equal(path.dirname(await fs.realpath(root)),await fs.realpath(source));
    await fs.rm(root,{recursive:true,force:true,maxRetries:8,retryDelay:100});
  });
  for (const name of await fs.readdir(source)) {
    if (name === 'governance.lock.json' || name.endsWith('.mjs') && !name.startsWith('test-')) await fs.copyFile(path.join(source,name),path.join(root,name));
  }
  const home = path.join(root,'home');
  const repo = path.join(root,'repo');
  await fs.mkdir(home); await fs.mkdir(repo);
  const thread = randomUUID(), turn = randomUUID();
  const db = new DatabaseSync(path.join(home,'state_5.sqlite'));
  db.exec('CREATE TABLE threads(id TEXT,archived INTEGER,cwd TEXT)');
  db.prepare('INSERT INTO threads VALUES (?,0,?)').run(thread,repo);
  db.close();
  const history = new DatabaseSync(path.join(home,'thread_history_1.sqlite'));
  history.exec('CREATE TABLE thread_turns(thread_id TEXT, turn_id TEXT, status TEXT,error_json TEXT, started_at INTEGER,rollout_ordinal INTEGER)');
  history.prepare("INSERT INTO thread_turns VALUES (?,?,'inProgress',NULL,1,1)").run(thread,turn);
  history.close();
  // Isola observação de hardware e execução do modelo; MCP, persistência, hook e HTTP são reais.
  await fs.writeFile(path.join(root,'continuity.ps1'),"Write-Output '{\"schema\":1,\"bootId\":\"test\",\"desktopInstance\":\"test\"}'");
  await fs.writeFile(path.join(root,'worker-runner.mjs'),'// runner inerte nesta fixture\n');
  await fs.writeFile(path.join(root,'config.json'),JSON.stringify({governance_dir:path.resolve(source,'../.ia.rules/resources/execution-role')}));
  await fs.writeFile(path.join(root,'watchdog.mjs'),'export async function reconcileJob() {}\n');
  const mon = path.join(root,'monitor.mjs');
  const raw = await fs.readFile(mon,'utf8');
  await fs.writeFile(mon,raw.replace('await listenPreferredM7Q(server);','await listenPreferredM7Q(server, HOST_M7Q, [0]);'));
  const load = name => import(pathToFileURL(path.join(root,name)).href);
  descriptor = await (await load('monitor.mjs')).ensureMonitor();
  const { callLocalWorker } = await load('mcp-call.mjs');
  const { checkStop, handoffSchema } = await load('handoff.mjs');
  const env = {...process.env, LOCAL_CODEX_HOME:home, CODEX_HOME:home};
  delete env.LOCAL_WORKER_JOB_ID;
  const call = async (name,args) => JSON.parse(await callLocalWorker({name,args,env,serverPath:path.join(root,'server.mjs')}));
  const context = {previous:{action:'Corrigir a soma',result:'Três testes passaram',status:'Concluída',remaining:['Publicar a correção']},
    goal:'Publicar a calculadora',objective:'Verificar a margem',action:'Testar o limite verde',
    unit_pending:['Executar o teste de margem','Revisar o resultado'],global_pending:['Publicar a correção','Validar o pacote']};
  const args = {repoPath:repo,thread_id:thread,task:'Testar o limite verde'};
  assert.equal(handoffSchema.safeParse({...context,previous:undefined}).success,false);
  assert.equal(handoffSchema.safeParse({...context,unit_pending:[]}).success,false);
  const started = await call('local_analyze',{...args,handoff:context});
  assert.equal(started.status,'RUNNING');
  let expectedJob = started.job_id;
  const final = started.handoff.final_message;
  assert.ok(final.indexOf('**Retomada anterior**') < final.indexOf('**Novo repasse**'));
  for (const fact of [...Object.values(context.previous).flat(),context.goal,context.objective,context.action,...context.unit_pending,...context.global_pending]) assert.ok(final.includes(fact));
  assert.ok(final.includes(']('+started.monitor_url+')'));
  assert.equal((await fetch(started.monitor_url)).status,200);
  assert.equal((await fetch(started.monitor_index_url)).status,200);
  const event = {hook_event_name:'Stop',cwd:repo,session_id:thread,turn_id:turn,last_assistant_message:final};
  assert.deepEqual(await checkStop(event),{});
  const dispatchFile = path.join(root,'jobs',expectedJob,'dispatch.json');
  const dispatchBytes = await fs.readFile(dispatchFile);
  await fs.unlink(dispatchFile);
  await assert.rejects(checkStop(event),/recibo confirmado/);
  await fs.writeFile(dispatchFile,dispatchBytes);
  for (const bad of [final.replace(started.monitor_url,'http://localhost/'),final.replace('**Retomada anterior**',''),final.replace('Validar o pacote','Demais pendências'),null]) {
    assert.equal((await checkStop({...event,last_assistant_message:bad})).decision,'block');
  }
  assert.equal((await checkStop({...event,last_assistant_message:'',stop_hook_active:true})).continue,false);
  assert.deepEqual(await checkStop({...event,session_id:randomUUID(),last_assistant_message:''}),{});
  assert.deepEqual(await checkStop({...event,turn_id:randomUUID(),last_assistant_message:''}),{});
  await assert.rejects(checkStop({...event,cwd:home}),/divergente/);
  await fs.writeFile(path.join(root,'monitor.json'),JSON.stringify({...descriptor,token:'0'.repeat(64)}));
  await assert.rejects(checkStop(event),/indisponível/);
  await fs.writeFile(path.join(root,'monitor.json'),JSON.stringify(descriptor));
  const busy = await call('local_analyze',args);
  assert.equal(busy.status,'WORKER_BUSY'); assert.equal(busy.handoff,undefined);
  const stateFile = path.join(root,'jobs',expectedJob,'state.json');
  const state = JSON.parse(await fs.readFile(stateFile,'utf8'));
  await fs.writeFile(stateFile,JSON.stringify({...state,status:'CANCELLED'}));
  assert.deepEqual(await checkStop({...event,last_assistant_message:''}),{});
  const legacy = await call('local_analyze',args);
  expectedJob=legacy.job_id;
  assert.equal(legacy.handoff.status,'CONTEXT_REQUIRED');
  const first = {...context,previous:null};
  const recovered = await call('local_status',{job_id:expectedJob,thread_id:thread,handoff:first});
  assert.match(recovered.handoff.final_message,/Primeiro repasse/);
  assert.deepEqual(await checkStop({...event,last_assistant_message:recovered.handoff.final_message}),{});
  assert.equal((await call('local_status',{job_id:expectedJob})).handoff.final_message,recovered.handoff.final_message);
  assert.equal((await fs.readdir(path.join(root,'jobs'))).filter(x=>x.includes('-')&&!x.startsWith('.')).length,2);
});
