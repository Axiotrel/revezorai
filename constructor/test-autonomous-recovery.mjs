import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import http from 'node:http';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {setTimeout as sleep} from 'node:timers/promises';

async function fixture(t,freeze=false,extra={},original=null,transport={}) {
  const parent=await fs.realpath('localworker');
  const home=await fs.mkdtemp(path.join(parent,'.recovery-'));
  const repo=path.join(home,'target');
  const calls=[];
  const server=http.createServer(async (req,res)=>{
    if(req.url!=='/api/chat') return res.end('{"models":[]}');
    let body='';
    for await(const part of req) body+=part;
    calls.push({input:JSON.parse(body),res,send:message=>res.end(JSON.stringify({message,done:true}))});
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{
    server.closeAllConnections();
    server.close();
    assert.equal(path.dirname(await fs.realpath(home)),parent);
    await fs.rm(home,{recursive:true,force:true,maxRetries:8,retryDelay:200});
  });
  for(const file of await fs.readdir('src/localworker')) {
    if(file.endsWith('.mjs')||file==='AGENTS.md'||file==='governance.lock.json')
      await fs.copyFile(path.join('src/localworker',file),path.join(home,file));
  }
  // A concorrência de outros modelos da máquina não é entrada deste teste.
  // Somente o orçamento de hardware é fixado. API e runner são processos reais.
  const core=path.join(home,'worker-core.mjs');
  await fs.writeFile(core,(await fs.readFile(core,'utf8')).replaceAll('os.freemem()', 'os.totalmem()')
    .replace('async function gpuMemoryBudgetR8N() {','async function gpuMemoryBudgetR8N() { return null;'));
  if (freeze==='result') {
    const runner=path.join(home,'worker-runner.mjs');
    const marker='await atomicText(path.join(dir,"result.pending"),result);';
    const source=await fs.readFile(runner,'utf8');
    assert.ok(source.includes(marker));
    await fs.writeFile(runner,source.replace(marker,marker+' Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,60000);'));
  } else if (freeze) {
    // Bloqueia de fato o event loop só no primeiro runner após o envio HTTP.
    await fs.writeFile(path.join(home,'freeze.mjs'),`
      import http from 'node:http';
      import fs from 'node:fs';
      const request=http.request;
      http.request=function(...args){
        const req=request.apply(this,args);
        if(req.path==='/api/chat'&&!fs.existsSync('frozen')){
          req.once('finish',()=>{fs.writeFileSync('frozen','1'); Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,30000)});
        }
        return req;
      };
    `);
    const runner=path.join(home,'worker-runner.mjs');
    await fs.writeFile(runner,"import './freeze.mjs';\n"+await fs.readFile(runner,'utf8'));
  }
  await fs.writeFile(path.join(home,'delivery.mjs'),`
    import fs from 'node:fs/promises';
    export async function deliver(id){await fs.appendFile(new URL("sent",import.meta.url),id+"\\n")}
    export function codexCommand(){} export function notify(){} export function restoreQueuedCallback(){} export function causalDeliveryCandidateC9R(){return false}
  `);
  await fs.writeFile(path.join(home,'config.json'),JSON.stringify({
    governance_dir:path.resolve('.ia.rules/resources/execution-role'),
    ollama_url:'http://127.0.0.1:'+server.address().port,ollama_attempt_timeout_ms:freeze?30000:5000,ollama_attempts:2,...transport
  }));
  await fs.mkdir(repo);
  const git=(...args)=>execFileSync('git',args,{cwd:repo,windowsHide:true});
  git('init','-q');
  if (original!==null) {
    await fs.writeFile(path.join(repo,'prova.txt'),original);
    git('add','prova.txt');
  }
  git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-q','--allow-empty','-m','base');
  const load=name=>import(pathToFileURL(path.join(home,name+'.mjs')).href);
  const queue=await load('serial-queue'),store=await load('job-store'),watch=await load('watchdog');
  const {job_id:id}=await queue.enqueue({repoPath:repo,thread_id:randomUUID(),task:'Gravar prova.txt uma vez',
    mode:'write',commit_policy:'supervisor',required_change_paths:['prova.txt'],queue:{id:randomUUID()},...extra});
  const dir=store.jobDir(id);
  const state=()=>store.getState(id);
  async function waitFor(fn) {
    const deadline=Date.now()+45000;
    do {
      if(await fn()) return;
      if((await state()).status==='FAILED') break;
      await sleep(100);
    }while(Date.now()<deadline);
    const read=f=>fs.readFile(path.join(dir,f),'utf8').catch(()=>'');
    assert.fail(JSON.stringify(await state())+' '+(await read('error.txt')).slice(0,700)+' '+(await read('runner-stderr.log')).slice(-700));
  }
  const advance=async index=>{
    await waitFor(()=>calls.length>index);
    return calls[index];
  };
  const crash=async (freeze=false)=>{
    const s=await state();
    assert.equal(s.phase,'ollama_request');
    assert.ok(s.checkpoint);
    if (!freeze) {
      process.kill(s.pid,'SIGKILL');
      await waitFor(()=>!store.alive(s.pid));
    }
    // Avançar apenas o vencimento, nunca o relógio da máquina.
    await store.setState(id,{...s,heartbeat_at:new Date(Date.now()-130000).toISOString()});
    await Promise.all([watch.reconcileJob(id),watch.reconcileJob(id)]);
  };
  await queue.promoteNext();
  return {id,repo,dir,state,calls,advance,crash,waitFor,home,store,watch,queue};
}

test('dois encerramentos, reserva única, escrita e entrega únicas, resposta vazia corrigida',async t=>{
  const f=await fixture(t);
  (await f.advance(0)).send({role:'assistant',tool_calls:[{function:{name:'write_file',arguments:{path:'prova.txt',content:'prova única'}}}]});
  const second=await f.advance(1);
  const file=path.join(f.repo,'prova.txt');
  assert.equal(await fs.readFile(file,'utf8'),'prova única');
  const stat=await fs.stat(file);
  for(let i=2;i<=3;i++){
    await f.crash();
    const next=await f.advance(i);
    assert.deepEqual(next.input.messages,second.input.messages);
    assert.equal((await f.state()).completed_tools,1);
  }
  f.calls[3].send({role:'assistant',content:''});
  const correction=await f.advance(4);
  assert.deepEqual(correction.input.tools,[]);
  correction.send({role:'assistant',content:'Concluído.'});
  await f.waitFor(()=>fs.stat(path.join(f.home,'sent')).then(()=>true,()=>false));
  assert.equal((await f.state()).status,'COMPLETED');
  assert.equal((await f.state()).recovery_count,2);
  assert.equal((await fs.stat(file)).mtimeMs,stat.mtimeMs);
  assert.equal(await fs.readFile(path.join(f.home,'sent'),'utf8'),f.id+'\n');
  assert.equal(f.calls.length,5);
});

test('API travada expira mesmo sem teto global e preserva a solicitação',async t=>{
  const f=await fixture(t);
  const first=await f.advance(0);
  const retry=await f.advance(1);
  assert.deepEqual(retry.input.messages,first.input.messages);
  retry.send({role:'assistant',tool_calls:[{function:{name:'write_file',arguments:{path:'prova.txt',content:'ok'}}}]});
  (await f.advance(2)).send({role:'assistant',content:'Pronto.'});
  await f.waitFor(()=>fs.stat(path.join(f.home,'sent')).then(()=>true,()=>false));
  assert.equal((await f.state()).status,'COMPLETED');
});

test('runner congelado é identificado antes de substituição na mesma reserva',async t=>{
  const f=await fixture(t,true);
  const first=await f.advance(0);
  const {pid}=await f.state();
  await f.crash(true);
  const retry=await f.advance(1);
  assert.equal(f.store.alive(pid),false);
  assert.deepEqual(retry.input.messages,first.input.messages);
  retry.send({role:'assistant',tool_calls:[{function:{name:'write_file',arguments:{path:'prova.txt',content:'ok'}}}]});
  (await f.advance(2)).send({role:'assistant',content:'Pronto.'});
  await f.waitFor(()=>fs.stat(path.join(f.home,'sent')).then(()=>true,()=>false));
  assert.equal((await f.state()).status,'COMPLETED');
});

test('morte durante comando com efeito não autoriza repetir a escrita',async t=>{
  const f=await fixture(t,false,{authorized_commands:[{id:'escrever',mode:'write',program:process.execPath,
    args:['-e',"require('fs').appendFileSync('prova.txt','X');setTimeout(()=>{},1500)"]}],command_sequence:['escrever']});
  const file=path.join(f.repo,'prova.txt');
  await f.waitFor(()=>fs.stat(file).then(()=>true,()=>false));
  const s=await f.state();
  assert.equal(s.checkpoint,null);
  process.kill(s.pid,'SIGKILL');
  await f.waitFor(()=>!f.store.alive(s.pid));
  await f.store.setState(f.id,{...s,heartbeat_at:new Date(Date.now()-130000).toISOString()});
  await f.watch.reconcileJob(f.id);
  assert.equal((await f.state()).status,'FAILED');
  assert.equal(await fs.readFile(file,'utf8'),'X');
  assert.equal(f.calls.length,0);
  await sleep(1600);
});

test('travamento após a conclusão preserva o resultado e libera a reserva sem repetir o comando',async t=>{
  const f=await fixture(t,'result',{authorized_commands:[{id:'escrever',mode:'write',program:process.execPath,
    args:['-e',"require('fs').appendFileSync('prova.txt','X');console.log('unico')"]}],command_sequence:['escrever']});
  await f.waitFor(()=>fs.stat(path.join(f.dir,'result.pending')).then(()=>true,()=>false));
  const s=await f.state();
  assert.equal(s.checkpoint,null);
  assert.ok(f.store.alive(s.pid));
  await f.store.setState(f.id,{...s,heartbeat_at:new Date(Date.now()-130000).toISOString()});
  await f.watch.reconcileJob(f.id);
  assert.equal(f.store.alive(s.pid),false);
  assert.equal((await f.state()).status,'COMPLETED');
  assert.match(await fs.readFile(path.join(f.dir,'result.md'),'utf8'),/unico/);
  assert.equal(await fs.readFile(path.join(f.repo,'prova.txt'),'utf8'),'X');
  assert.equal(f.calls.length,0);
});

test('resultado persistido precede nova chamada após interrupção',async t=>{
  const f=await fixture(t);
  await f.advance(0);
  const {pid}=await f.state();
  process.kill(pid,'SIGKILL');
  await f.waitFor(()=>!f.store.alive(pid));
  await fs.writeFile(path.join(f.dir,'result.pending'),'evidência final');
  await f.watch.reconcileJob(f.id);
  assert.equal((await f.state()).status,'COMPLETED');
  assert.match(await fs.readFile(path.join(f.dir,'result.md'),'utf8'),/^evidência final/);
  assert.equal(f.calls.length,1);
});

test('edição validada compõe import e uso antes da primeira gravação e do único verificador',async t=>{
  const original="import {a} from './lib';\n// corpo\na();\n";
  const changed="import {a,b} from './lib';\n// corpo\na();b();\n";
  const f=await fixture(t,false,{expect_changes:true,finish_after_validation:true,required_read_paths:['prova.txt'],
    required_command_ids:['validar'],authorized_commands:[{id:'validar',mode:'read-only',program:process.execPath,
    args:['-e',"require('node:assert/strict').equal(require('fs').readFileSync('prova.txt','utf8'),"+JSON.stringify(changed)+")"],
    required_text:['b();']}]},original);
  const action=await f.advance(0);
  const definition=action.input.tools.find(t=>t.function.name==='edit_file').function.parameters;
  assert.deepEqual(definition.properties.path.enum,['prova.txt']);
  const edit=additional_edits=>({role:'assistant',tool_calls:[{function:{name:'edit_file',
    arguments:{path:'prova.txt',before:'{a}',after:'{a,b}',additional_edits}}}]});
  action.send(edit([{before:'inexistente',after:'b();'}]));
  const correction=await f.advance(1);
  assert.equal(await fs.readFile(path.join(f.repo,'prova.txt'),'utf8'),original);
  correction.send(edit([{before:'a();',after:'a();b();'}]));
  await f.waitFor(()=>fs.stat(path.join(f.home,'sent')).then(()=>true,()=>false));
  assert.equal((await f.state()).status,'COMPLETED');
  assert.equal(await fs.readFile(path.join(f.repo,'prova.txt'),'utf8'),changed);
  const evidence=(await fs.readFile(path.join(f.dir,'evidence.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
  assert.deepEqual(evidence.map(e=>[e.tool,e.outcome]),[
    ['read_file','ok'],['edit_file','rejected'],['edit_file','ok'],['run_authorized_command','ok']]);
});

const proof='proof.test.cjs';
const source="const test=require('node:test'),a=require('node:assert/strict'); test('soma',()=>a.strictEqual(2+1,4));\n";
const change=(before='2+1',after='2+2')=>({role:'assistant',tool_calls:[{function:{name:'edit_file',arguments:{path:proof,before,after}}}]});
const evidence=async f=>(await fs.readFile(path.join(f.dir,'evidence.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
const delivered=async f=>{
  for(let i=0;i<200;i++) {
    if(await fs.stat(path.join(f.home,'sent')).then(s=>s.size>0,()=>false)) return;
    await sleep(100);
  }
  assert.fail('Entrega ausente. '+JSON.stringify(await f.state()));
};
async function failingTest(t,repeatable=true){
  const f=await fixture(t,false,{expect_changes:true,finish_after_validation:true,required_change_paths:[proof],
    required_command_ids:['check'],authorized_commands:[{id:'check',mode:'read-only',program:process.execPath,
    args:['--test',proof],network:false,repeatable,required_text:['strictEqual']}]});
  (await f.advance(0)).send({role:'assistant',content:JSON.stringify({action:'create',text:source})});
  return f;
}

test('correção assistida sobrevive ao encerramento sem repetir criação ou primeiro teste',async t=>{
  const f=await failingTest(t);
  const fix=await f.advance(1);
  assert.deepEqual(fix.input.tools.map(t=>t.function.name),['edit_file']);
  assert.match(JSON.stringify(fix.input.messages),/ERR_ASSERTION/);
  await f.crash();
  const retry=await f.advance(2);
  assert.deepEqual(retry.input.messages,fix.input.messages);
  retry.send(change());
  await delivered(f);
  assert.equal((await f.state()).status,'COMPLETED');
  assert.equal(await fs.readFile(path.join(f.repo,proof),'utf8'),source.replace('2+1','2+2'));
  assert.deepEqual((await evidence(f)).map(e=>[e.tool,e.outcome]),[
    ['write_file','ok'],['run_authorized_command','error'],['edit_file','ok'],['run_authorized_command','ok']]);
  assert.equal(await fs.readFile(path.join(f.home,'sent'),'utf8'),f.id+'\n');
});

test('correção assistida preserva o verificador independente no formato spec',async t=>{
  const check="const test=require('node:test'),a=require('node:assert/strict'); test('arquivo',()=>a.strictEqual(require('node:fs').readFileSync('prova.txt','utf8'),'final'));\n";
  const f=await fixture(t,false,{expect_changes:true,finish_after_validation:true,required_command_ids:['check'],
    authorized_commands:[{id:'check',mode:'read-only',program:process.execPath,
    args:['--test','--test-reporter=spec',proof],network:false,repeatable:true}]});
  const first=await f.advance(0);
  await fs.writeFile(path.join(f.repo,proof),check);
  first.send({role:'assistant',content:JSON.stringify({action:'create',text:'inicial'})});
  (await f.advance(1)).send({role:'assistant',tool_calls:[{function:{name:'edit_file',arguments:{
    path:'prova.txt',before:'inicial',after:'final'}}}]});
  await delivered(f);
  assert.equal((await f.state()).status,'COMPLETED');
  assert.equal(await fs.readFile(path.join(f.repo,proof),'utf8'),check);
  assert.equal(await fs.readFile(path.join(f.repo,'prova.txt'),'utf8'),'final');
  assert.equal(f.calls.length,2);
});

for(const restore of [false,true]) test('correção assistida de alvo existente com filtro '+(restore?'recusa reversão':'valida trechos'),async t=>{
  const check="const test=require('node:test'),a=require('node:assert/strict'); test('caso',()=>a.strictEqual(require('node:fs').readFileSync('prova.txt','utf8'),'final'));\n";
  const f=await fixture(t,false,{expect_changes:true,finish_after_validation:true,required_command_ids:['check'],
    required_read_paths:['prova.txt'],authorized_commands:[{id:'check',mode:'read-only',program:process.execPath,
    args:['--test','--test-name-pattern=caso',proof],network:false,repeatable:true}]},'base');
  const first=await f.advance(0);
  await fs.writeFile(path.join(f.repo,proof),check);
  const edit=(before,after)=>({role:'assistant',tool_calls:[{function:{name:'edit_file',arguments:{path:'prova.txt',before,after}}}]});
  first.send(edit('base','parcial'));
  (await f.advance(1)).send(edit('parcial',restore?'base':'final'));
  await delivered(f);
  assert.equal((await f.state()).status,restore?'FAILED':'COMPLETED');
  assert.equal(await fs.readFile(path.join(f.repo,proof),'utf8'),check);
  assert.equal(await fs.readFile(path.join(f.repo,'prova.txt'),'utf8'),restore?'parcial':'final');
  assert.equal((await evidence(f)).filter(e=>e.tool==='run_authorized_command').length,restore?1:2);
  assert.equal(f.calls.length,2);
});

test('correção assistida respeita verificador não repetível',async t=>{
  const f=await failingTest(t,false);
  await delivered(f);
  assert.equal((await f.state()).status,'FAILED');
  assert.equal(f.calls.length,1);
  assert.equal((await evidence(f)).length,2);
});

test('correção assistida preserva mudança concorrente',async t=>{
  const f=await failingTest(t);
  const fix=await f.advance(1);
  await fs.writeFile(path.join(f.repo,proof),source+'// externo');
  fix.send(change());
  await delivered(f);
  assert.equal((await f.state()).error_kind,'NEEDS_SUPERVISOR');
  assert.equal(await fs.readFile(path.join(f.repo,proof),'utf8'),source+'// externo');
  assert.equal((await evidence(f)).length,2);
});

for (const [scenario,proposal,reason] of [
  ['nova falha',change('2+1','2+3'),/ERR_ASSERTION/],
  ['troca de teste',change("soma',()=>a.strictEqual(2+1","outro',()=>a.strictEqual(2+2"),/TEST_SET_CHANGED/]
]) test('correção assistida encerra sem aceite após '+scenario,async t=>{
  const f=await failingTest(t);
  (await f.advance(1)).send(proposal);
  await delivered(f);
  assert.equal((await f.state()).status,'FAILED');
  assert.equal(f.calls.length,2);
  const actions=await evidence(f);
  assert.equal(actions.length,4);
  assert.match(actions.at(-1).result,reason);
});

for(const enough of [true,false]) test('síntese após repetição de leituras com prova '+(enough?'suficiente':'insuficiente'),async t=>{
  const f=await fixture(t,false,{task:'Descreva prova.txt',mode:'read-only',required_change_paths:[],
    required_read_paths:['prova.txt'],expect_changes:false},'evidência teste\n');
  for(let i=0;i<3;i++) (await f.advance(i)).send({role:'assistant',tool_calls:[{function:{name:'read_file',arguments:{path:'prova.txt'}}}]});
  const last=await f.advance(3);
  assert.deepEqual(last.input.tools,[]);
  last.send({role:'assistant',content:enough?'prova.txt contém evidência teste.':'NEEDS_SUPERVISOR falta uma referência.'});
  await delivered(f);
  assert.equal((await f.state()).status,enough?'COMPLETED':'FAILED');
  if(!enough) assert.equal((await f.state()).error_kind,'NEEDS_SUPERVISOR');
  assert.equal(f.calls.length,4);
  assert.equal((await evidence(f)).length,3);
});

for(const complete of [true,false]) test('fluxo de criação '+(complete?'renova por conteúdo sem repetir':'incompleto não grava'),async t=>{
  const f=await fixture(t,false,{expect_changes:true,finish_after_validation:true,required_command_ids:['check'],
    authorized_commands:[{id:'check',mode:'read-only',program:process.execPath,
    args:['-e',"require('node:assert/strict').equal(require('fs').readFileSync('prova.txt','utf8'),'ação')"]}]});
  const {input,res}=await f.advance(0);
  assert.equal(input.stream,true);
  const frame=(content,done=false)=>JSON.stringify({done,message:{role:'assistant',content}})+'\n';
  res.writeHead(200,{'Content-Type':'application/x-ndjson'});
  res.write(frame('{"action":"create",'));
  if(complete) await sleep(3000);
  const body=Buffer.from(frame('"text":"ação"}'));
  const cut=body.indexOf(Buffer.from('ç'))+1;
  res.write(body.subarray(0,cut));
  res.write(body.subarray(cut));
  if(complete) await sleep(3000);
  assert.equal(await fs.stat(path.join(f.repo,'prova.txt')).then(()=>true,()=>false),false);
  res.end(complete?frame('',true):'');
  await delivered(f);
  assert.equal(f.calls.length,1);
  assert.equal((await f.state()).status,complete?'COMPLETED':'FAILED');
  if(complete) assert.equal(await fs.readFile(path.join(f.repo,'prova.txt'),'utf8'),'ação');
  else await assert.rejects(fs.stat(path.join(f.repo,'prova.txt')),{code:'ENOENT'});
});

test('fila autônoma promove outro chat após morte confirmada sem esperar o heartbeat',async t=>{
  const f=await fixture(t,false,{authorized_commands:[{id:'escrever',mode:'write',program:process.execPath,
    args:['-e',"require('fs').appendFileSync('prova.txt','X');setTimeout(()=>{},1600)"]}],command_sequence:['escrever']});
  const file=path.join(f.repo,'prova.txt');
  await f.waitFor(()=>fs.stat(file).then(()=>true,()=>false));
  const s=await f.state();
  assert.equal(s.checkpoint,null);
  const other=path.join(f.home,'outro');
  await fs.mkdir(other);
  execFileSync('git',['init','-q'],{cwd:other,windowsHide:true});
  const {job_id:next}=await f.queue.enqueue({repoPath:other,thread_id:randomUUID(),task:'Verificar versão',
    mode:'read-only',authorized_commands:[{id:'versao',mode:'read-only',program:process.execPath,args:['--version']}],
    command_sequence:['versao'],queue:{id:randomUUID()}});
  assert.equal((await f.store.getState(next)).phase,'waiting');
  process.kill(s.pid,'SIGKILL');
  await f.waitFor(()=>!f.store.alive(s.pid));
  await Promise.all([f.watch.serviceQueue(),f.watch.serviceQueue()]);
  assert.equal((await f.state()).status,'FAILED');
  for(let i=0;i<150 && (await f.store.getState(next)).status!=='COMPLETED';i++) await sleep(100);
  assert.equal((await f.store.getState(next)).status,'COMPLETED');
  await delivered(f);
  assert.equal(await fs.readFile(path.join(f.home,'sent'),'utf8'),next+'\n');
  assert.equal(await fs.readFile(file,'utf8'),'X');
  assert.equal(f.calls.length,0);
});

test('fila autônoma recupera checkpoint com heartbeat recente após kill',async t=>{
  const f=await fixture(t);
  const first=await f.advance(0);
  const s=await f.state();
  process.kill(s.pid,'SIGKILL');
  await f.waitFor(()=>!f.store.alive(s.pid));
  await Promise.all([f.watch.serviceQueue(),f.watch.serviceQueue()]);
  const resumed=await f.advance(1);
  assert.deepEqual(resumed.input.messages,first.input.messages);
  assert.equal(resumed.input.stream,true);
  const res=resumed.res;
  res.writeHead(200,{'Content-Type':'application/x-ndjson'});
  res.write(JSON.stringify({done:false,message:{role:'assistant',content:'',tool_calls:[
    {function:{name:'write_file',arguments:{path:'prova.txt',content:'OK'}}}]}})+'\n');
  await f.waitFor(async()=> (await f.state()).phase==='ollama_progress');
  assert.equal((await f.state()).model_attempt,1);
  await assert.rejects(fs.stat(path.join(f.repo,'prova.txt')),{code:'ENOENT'});
  res.end(JSON.stringify({done:true,message:{role:'assistant',content:''}})+'\n');
  (await f.advance(2)).send({role:'assistant',content:'Pronto.'});
  await delivered(f);
  assert.equal((await f.state()).status,'COMPLETED');
  assert.equal((await f.state()).recovery_count,1);
  assert.equal(await fs.readFile(path.join(f.repo,'prova.txt'),'utf8'),'OK');
  assert.equal(await fs.readFile(path.join(f.home,'sent'),'utf8'),f.id+'\n');
});

test('duas tentativas silenciosas encerram mesmo com processo e heartbeat presentes',async t=>{
  const f=await fixture(t,false,{},null,{ollama_attempts:4,ollama_attempt_timeout_ms:1800});
  await f.advance(0);
  await delivered(f);
  assert.equal(f.calls.length,2);
  const s=await f.state();
  assert.equal(s.status,'FAILED');
  assert.equal(s.error_kind,'WORKER_INFRA_ERROR');
  assert.equal(s.completed_tools,0);
  await assert.rejects(fs.stat(path.join(f.repo,'prova.txt')),{code:'ENOENT'});
});

test('checkpoint alterado é recusado antes de nova inferência',async t=>{
  const f=await fixture(t);
  await f.advance(0);
  await fs.writeFile(path.join(f.dir,'resume.json'),'{}');
  await f.crash();
  await f.waitFor(async()=> (await f.state()).status==='FAILED');
  assert.equal((await f.state()).error_kind,'NEEDS_SUPERVISOR');
  assert.equal(f.calls.length,1);
});
