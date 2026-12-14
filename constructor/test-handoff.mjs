import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { promises as fs } from 'node:fs';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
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
  // A autoridade do chat/turno continua sendo o SQLite real. A observação
  // sintética de hardware não deve depender de iniciar PowerShell em 15 s.
  const continuity = path.join(root,'continuity.mjs');
  const native = await fs.readFile(continuity,'utf8');
  const observe = 'const observation=await observeContinuityU6C();';
  assert.ok(native.includes(observe));
  await fs.writeFile(continuity,native.replace(observe,'const observation={schema:1,bootId:"test",desktopInstance:"test"};'));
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
  // Primeiro despacho em um perfil sem hook ou cadastro de projetos.
  await assert.rejects(call('local_analyze',{...args,repoPath:home}),/WORKER_REQUEST_REJECTED: thread_id pertence a conversa de outro diretório/);
  const prepared = await call('local_monitor',{memory_mode:'write',prepare_queue_id:true});
  assert.deepEqual(prepared.operational_memory,[]);
  assert.match(prepared.queue_id,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
  assert.equal(prepared.jobs_retained,0);
  assert.equal(handoffSchema.safeParse({...context,previous:undefined}).success,false);
  assert.equal(handoffSchema.safeParse({...context,unit_pending:[]}).success,false);
  const started = await call('local_analyze',{...args,handoff:context});
  assert.equal(started.status,'RUNNING');
  const persisted = JSON.parse(await fs.readFile(path.join(root,'jobs',started.job_id,'request.json'),'utf8'));
  assert.equal(persisted.thread_id,thread);
  assert.equal(persisted.repoPath,await fs.realpath(repo));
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

  // Cliente com fila recebe aceite durável enquanto o legado ainda ocupa o Worker.
  const queueKey=randomUUID();
  const queuedArgs={...args,handoff:context,queue:{id:queueKey,independence:'Leitura de arquivo distinto, sem depender do resultado da unidade ativa.'}};
  const queued=await call('local_analyze',queuedArgs);
  assert.equal(queued.status,'QUEUED');
  assert.match(queued.handoff.final_message,/QUEUED na atribuição/);
  assert.deepEqual(await checkStop({...event,last_assistant_message:queued.handoff.final_message}),{});
  assert.equal((await call('local_analyze',queuedArgs)).job_id,queued.job_id);
  const api=new URL(queued.monitor_index_url);api.pathname='/api/queue';
  const inventory=await (await fetch(api)).json();
  assert.equal(inventory.active.id,expectedJob);
  assert.equal(inventory.waiting[0].id,queued.job_id);
  // O mesmo cabeçalho deve levar do detalhe e da fila aos estados persistidos.
  const navRoutes = ['/', '/history', '/running', '/queue'];
  for (const route of [...navRoutes, '/job/'+expectedJob]) {
    const url = new URL(queued.monitor_index_url);
    url.pathname = route;
    const response = await fetch(url);
    assert.equal(response.status,200);
    const html = await response.text();
    const nav = html.match(/<nav aria-label="Navegação dos jobs"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
    assert.ok(nav,route);
    const links = [...nav.matchAll(/<a href="([^"]+)"([^>]*)><span aria-hidden="true">[^<]+<\/span>([^<]+)<\/a>/g)];
    assert.deepEqual(links.map(link=>link[3]),['Todos os jobs','Histórico','Em andamento','Enfileirados']);
    assert.deepEqual(links.map(link=>new URL(link[1],url).pathname),navRoutes);
    for (const link of links) {
      const dest = new URL(link[1],url);
      assert.equal(dest.search,url.search);
      assert.equal(link[2].includes('aria-current="page"'),dest.pathname===route);
    }
    assert.doesNotMatch(html,/<(?:link|script|img)\b[^>]*(?:src|href)=["']https?:/i);
    url.search='';
    assert.equal((await fetch(url)).status,403);
  }
  api.pathname='/api/jobs';
  const store = await load('job-store.mjs');
  // O runner da fixture é inerte. O recibo de despacho não substitui o estado do processo.
  await store.setState(expectedJob,{...await store.getState(expectedJob),status:'RUNNING'});
  for (const [area, status] of [['history','CANCELLED'],['running','RUNNING']]) {
    api.searchParams.set('area',area);
    api.searchParams.set('limit','1');
    const scoped = await (await fetch(api)).json();
    assert.equal(scoped.total,1,area);
    assert.deepEqual(scoped.jobs.map(job=>job.status),[status]);
    assert.deepEqual(scoped.statuses,[status]);
    api.searchParams.set('status','QUEUED');
    assert.equal((await (await fetch(api)).json()).total,0);
    api.searchParams.delete('status');
  }
  api.searchParams.delete('area');
  api.searchParams.delete('limit');
  api.pathname='/queue';
  assert.match(await (await fetch(api)).text(),/Aguardando execução/);
  api.pathname='/api/job/'+queued.job_id+'/cancel';
  assert.equal((await (await fetch(api,{method:'POST'})).json()).status,'CANCELLED');

  // Migração de dois jobs antigos; um erro com o mesmo texto em outra raiz
  // ou uma consulta read-only nunca deve alterar o saldo da escrita.
  await store.setState(expectedJob,{...await store.getState(expectedJob),status:'COMPLETED'});
  const write = {...args,mode:'write',expect_changes:true,required_change_paths:['soma.cjs']};
  const markStagnant = async id => {
    await store.setState(id,{...await store.getState(id),status:'FAILED',error_kind:'WORKER_INCOMPLETE',failure_code:'NO_PROGRESS'});
  };
  const older = await store.createJob(write);
  await markStagnant(older.job_id);
  const newer = await store.createJob(write);
  await store.setState(newer.job_id,{...await store.getState(newer.job_id),status:'FAILED',error_kind:'WORKER_INCOMPLETE'});
  await fs.writeFile(path.join(root,'jobs',newer.job_id,'error.txt'),'WORKER_INCOMPLETE: Error: WORKER_INCOMPLETE: ausência de progresso verificável em quatro ações; última estratégia read_file');
  const interleaved = await store.createJob({...args,mode:'read-only'});
  await store.setState(interleaved.job_id,{...await store.getState(interleaved.job_id),status:'COMPLETED'});
  const pointer = path.join(root,'handoffs',thread+'.json');
  await fs.writeFile(pointer,JSON.stringify({job_id:interleaved.job_id,turn_id:turn}));
  const beforeJobs = await store.listJobs();
  await assert.rejects(call('local_analyze',write),/WORKER_REQUEST_REJECTED.*Escritas estagnadas/s);
  assert.deepEqual(await store.listJobs(),beforeJobs);
  assert.equal(JSON.parse(await fs.readFile(pointer,'utf8')).job_id,interleaved.job_id);
  const diagnostic = await store.createJob({...args,mode:'read-only'});
  await store.setState(diagnostic.job_id,{...await store.getState(diagnostic.job_id),status:'COMPLETED'});
  const independent = await store.createJob({...write,thread_id:randomUUID()});
  await markStagnant(independent.job_id);
  await assert.rejects(store.createJob(write),/Escritas estagnadas/);
  const change = 'Aplicar a edição única e validar a soma com o teste independente.';
  const correction = {...write,task:change,recovery:{previous_job_id:newer.job_id,change},finish_after_validation:true,commit_policy:'supervisor',
    authorized_commands:[{id:'soma',mode:'read-only',program:process.execPath,args:['--test','soma.test.cjs'],description:'Verificar soma'}],required_command_ids:['soma']};
  const inline = {...correction.authorized_commands[0], args:['-e','process.exit(0)']};
  const {validatedEditError} = await load('delegation-policy.mjs');
  const check = command => validatedEditError({...correction,authorized_commands:[command]}, true);
  assert.match(check(inline),/Verificador inline/);
  assert.equal(check({...inline,acceptance_arg:1}),null);
  assert.match(check({...inline,acceptance_arg:2}),/acceptance_arg/);
  assert.equal(check({...inline,required_text:['indicador.svg']}),null);
  await assert.rejects(store.createJob({...correction,recovery:{previous_job_id:older.job_id,change}}),/Escritas estagnadas/);
  const corrective = await call('local_analyze',correction);
  assert.equal(corrective.status,'RUNNING');
  assert.equal((await store.readJson(path.join(store.jobDir(corrective.job_id),'request.json'))).finish_after_validation,true);
  await markStagnant(corrective.job_id);
  await assert.rejects(store.createJob({...correction,recovery:{previous_job_id:corrective.job_id,change}}),/também estagnou/);
  const proof = {...args,task:change,mode:'read-only',recovery:{previous_job_id:corrective.job_id,change},
    command_sequence:['soma'],required_command_ids:['soma'],authorized_commands:correction.authorized_commands.map(c=>({...c,mode:'read-only'}))};
  const failedProof = await store.createJob(proof);
  await store.setState(failedProof.job_id,{...await store.getState(failedProof.job_id),status:'FAILED'});
  await assert.rejects(store.createJob(write),/também estagnou/);
  const sequence = await store.createJob(proof);
  await store.setState(sequence.job_id,{...await store.getState(sequence.job_id),status:'COMPLETED'});
  const unguarded = await store.createJob(write);
  const legacyDir = path.join(root,'jobs',unguarded.job_id);
  await fs.writeFile(path.join(legacyDir,'request.json'),JSON.stringify(write));
  await fs.copyFile(path.join(source,'worker-runner.mjs'),path.join(root,'worker-runner.mjs'));
  await fs.copyFile(path.join(source,'AGENTS.md'),path.join(root,'AGENTS.md'));
  await fs.writeFile(path.join(root,'delivery.mjs'),'export async function deliver() {}');
  await promisify(execFile)(process.execPath,[path.join(root,'worker-runner.mjs'),unguarded.job_id],{env,windowsHide:true,timeout:30000});
  const refused = await store.getState(unguarded.job_id);
  assert.equal(refused.error_kind,'WORKER_INCOMPLETE');
  assert.equal(refused.step,0);
  assert.equal(refused.completed_tools,0);
  assert.match(await fs.readFile(path.join(legacyDir,'error.txt'),'utf8'),/provedor MCP anterior/);
});
