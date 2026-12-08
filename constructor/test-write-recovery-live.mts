// Teste opt-in de inferência. Usa o runtime instalado, sem callback ao Desktop.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {promises as fs} from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';
import {runWorkerFixture} from './worker-fixture.mjs';

test('modelo instalado lê, edita e valida uma unidade isolada', {skip:!process.env.LOCAL_WORKER_LIVE_TEST_ROOT}, async t => {
  const runtime = await fs.realpath(process.env.LOCAL_WORKER_LIVE_TEST_ROOT!);
  const load = name => import(pathToFileURL(path.join(runtime,name)).href);
  const {activeJob} = await load('job-store.mjs');
  assert.equal(await activeJob(runtime),null,'há um job real ativo; adiar este teste');
  const config = JSON.parse(await fs.readFile(path.join(runtime,'config.json'),'utf8'));
  const endpoint = new URL(config.ollama_url);
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(endpoint.hostname));
  assert.ok(!process.env.LOCAL_WORKER_JOB_ID);
  process.env.OLLAMA_URL = endpoint.origin;
  process.env.LOCAL_MODEL = config.model;
  process.env.LOCAL_WORKER_TIMEOUT_MS = '480000';
  const {runLocalAnalysis} = await load('worker-core.mjs');
  const parent = await fs.realpath(os.tmpdir());
  const repo = await fs.mkdtemp(path.join(parent,'worker-write-live-'));
  t.after(async () => {
    assert.equal(path.dirname(await fs.realpath(repo)),parent);
    await fs.rm(repo,{recursive:true,force:true,maxRetries:5});
  });
  execFileSync('git',['init','--quiet',repo],{windowsHide:true});
  await fs.writeFile(path.join(repo,'total.cjs'),'module.exports = (preco, unidades) => preco + unidades;\n');
  const oracle = "const a=require('node:assert/strict'),total=require('./total.cjs');a.equal(total(9,3),27);a.equal(total(8,0),0)";
  const commands = [{id:'validar',program:process.execPath,args:['-e',oracle],mode:'read-only',description:'Validar dois totais conhecidos'}];
  const actions = [];
  const models = new Set();
  let inferences = 0;
  const start = Date.now();
  try {
    await runWorkerFixture(runLocalAnalysis,repo,
      'Leia total.cjs uma vez. Corrija o cálculo de preço por quantidade usando multiplicação e execute o comando autorizado validar. Edite somente total.cjs.',
      'write',async e=>{
        if (e.phase==='tool_result') actions.push({tool:e.tool,outcome:e.outcome,progress:e.progress});
        if (e.phase==='ollama_response') {models.add(e.reported_model);inferences++;}
      },commands,true,['total.cjs'],false,0,8,{finish_after_validation:true,required_read_paths:['total.cjs'],required_command_ids:['validar']});
    execFileSync(process.execPath,['-e',oracle],{cwd:repo,windowsHide:true});
    assert.ok(actions.some(e=>e.tool==='run_authorized_command' && e.outcome==='ok'));
    assert.ok(models.has(config.model) || models.has(config.model+':latest'));
  } finally {
    t.diagnostic(JSON.stringify({models:[...models],inferences,elapsed_ms:Date.now()-start,actions}));
  }
});
