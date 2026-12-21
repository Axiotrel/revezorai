import { runWorkerFixture } from '../constructor/worker-fixture.mjs';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import { createServer } from 'node:http';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

test('edição e teste com servidor Ollama simulado e paridade do módulo distribuído', async t => {
  // A API Ollama deste teste é simulada e não carrega modelo na RAM do host.
  t.mock.method(os, 'freemem', () => os.totalmem());
  const parent = await fs.realpath(os.tmpdir());
  const repo = await fs.mkdtemp(path.join(parent, 'model-receipt-'));
  t.after(async () => {
    assert.equal(path.dirname(await fs.realpath(repo)), parent);
    await fs.rm(repo, { recursive: true, force: true,maxRetries:6,retryDelay:150 });
  });
  execFileSync('git', ['init', '--quiet', repo], { windowsHide: true });
  await fs.writeFile(path.join(repo, 'soma.cjs'), 'module.exports = (a, b) => a - b;\n');
  await fs.mkdir(path.join(repo, '.ia.rules'));
  const nested = path.join(repo, '.ia.rules', 'agents.local.md');
  await fs.writeFile(path.join(repo, 'agents.local.md'), 'MARCADOR_LOCAL_RAIZ');
  await fs.writeFile(nested, 'MARCADOR_LOCAL_INTERNO');
  const actions = [
    { name:'run_command', arguments:{program:'node',args:['--check']} },
    { name:'read_file', arguments:{path:'soma.cjs'} },
    ...Array.from({length:4},()=>({name:'read_file',arguments:{path:'soma.cjs'}})),
    { name: 'edit_file', arguments: { path: 'soma.cjs', before: 'a - b', after: 'a + b' } },
    { name: 'run_authorized_command', arguments: { id: 'validar' } },
  ];
  const sent = [];
  let mechanical = false;
  let partial = false;
  let editingCalls = 0;
  let creationCase = '';
  let literalCalls = 0;
  let documentCalls = 0;
  let testingDocument = false;
  const badge = 'actions/workflows/qualidade.yml/badge.svg';
  const digest = 'e'.repeat(64);
  let samples = 0;
  let sawGenericCommand = false;
  const server = createServer(async (req, res) => {
    try {
    if (req.url === '/api/ps') {
      samples++;
      return res.end(JSON.stringify({ models: [{ name: 'fixture:latest', digest, context_length: 32768 }] }));
    }
    if (req.url !== '/api/chat') { res.writeHead(404); return res.end(); }
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    const payload = JSON.parse(Buffer.concat(chunks).toString());
    const system = payload.messages[0].content;
    const generic = payload.tools?.find(tool=>tool.function.name==='run_command')?.function;
    if (generic) {
      sawGenericCommand = true;
      assert.deepEqual([...generic.parameters.properties.program.enum].sort(),['git','node','npm']);
      for (const term of ['git status ou diff','node --check','--test','npm test ou run'])
        assert.ok(generic.description.includes(term));
    }
    assert.equal(system.split('MARCADOR_LOCAL_RAIZ').length, 2);
    assert.equal(system.includes('MARCADOR_LOCAL_INTERNO'), !mechanical);
    if (mechanical) {
      assert.ok(!system.includes("Use somente run_authorized_command com um ID listado"));
      assert.ok(system.includes("A chamada do verificador está reservada ao runtime"));
      if (testingDocument) {
        assert.ok(system.includes(badge));
        assert.ok(!system.includes('MARCADOR_ARG_PRIVADO'));
        assert.equal(payload.messages.filter(m=>m.role==='tool' && m.tool_name==='read_file').length,1);
        assert.equal(await fs.readFile(path.join(repo,'README.md'),'utf8'),'CI pendente');
        const action = ++documentCalls === 1
          ? {name:'write_file',arguments:{path:'README.md',content:'CI'}}
          : {name:'edit_file',arguments:{path:'README.md',before:'CI pendente',after:'CI '+badge}};
        return res.end(JSON.stringify({model:'fixture:latest',message:{role:'assistant',content:'',tool_calls:[{function:action}]}}));
      }
      editingCalls++;
      const read = payload.messages.find(m=>m.role==='tool' && m.tool_name==='read_file');
      assert.ok(read?.content.includes('a - b'));
      if (creationCase) {
        assert.deepEqual(payload.tools, []);
        assert.deepEqual(payload.format.properties.action.enum, ['create','blocked']);
        assert.match(payload.messages.at(-1).content, /novo\.cjs/);
        if (creationCase.startsWith('literal-')) {
          const instruction = payload.messages.at(-1).content;
          literalCalls++;
          if (literalCalls === 2) {
            assert.ok(instruction.includes(badge));
            assert.match(instruction, /strings literais/);
          }
          const corrected = creationCase === 'literal-repair' && literalCalls === 2;
          const text = corrected ? 'module.exports = '+JSON.stringify(badge) : 'module.exports = /qualidade/;';
          return res.end(JSON.stringify({model:'fixture:latest',done:true,message:{role:'assistant',content:JSON.stringify({action:'create',text})}}));
        }
        if (creationCase === 'race') await fs.writeFile(path.join(repo,'novo.cjs'),'concurrent', {flag:'wx'});
        const proposal = creationCase === 'blocked' ? {action:'blocked',text:'Falta a assinatura.'}
          : {action:'create',text:'module.exports = 42;\n'};
        const message = {role:'assistant',content:JSON.stringify(proposal)};
        if (creationCase === 'rogue') Object.assign(message,{tool_calls:[{function:{name:'glob',arguments:{}}}]});
        return res.end(JSON.stringify({model:'fixture:latest',done:true,message}));
      }
      if (partial && !payload.messages.some(m=>m.role==='tool' && m.content.includes('MARCADOR_FINAL'))) {
        assert.ok(payload.tools.some(tool=>tool.function.name==='read_file'));
        return res.end(JSON.stringify({model:'fixture:latest',message:{role:'assistant',content:'',tool_calls:[
          {function:{name:'read_file',arguments:{path:'soma.cjs',startLine:290,endLine:400}}}]}}));
      }
      if (partial) {
        const extra=payload.messages.filter(m=>m.role==='tool' && m.tool_name==='read_file').at(-1);
        assert.match(extra.content,/\[linhas 301-\d+\/\d+\]/);
      }
      assert.deepEqual(payload.tools.map(tool=>tool.function.name).sort(),['edit_file','write_file']);
      return res.end(JSON.stringify({model:'fixture:latest',message:{role:'assistant',content:'',
        tool_calls:[{function:{name:'edit_file',arguments:{path:'soma.cjs',before:'a - b',after:'a + b'}}}]}}));
    }
    sent.push(payload.options);
    const batch = actions.splice(0,sent.length === 3 ? 4 : 1);
    if (sent.length === 4) {
      assert.ok(payload.tools.some(tool => tool.function.name === 'edit_file'));
      assert.ok(!payload.tools.some(tool => tool.function.name === 'read_file'));
      assert.ok(payload.messages.at(-1).content.startsWith('ADAPTACAO OPERACIONAL'));
      assert.ok(payload.messages.some(m=>m.role==='tool' && m.content.includes('a - b')));
    }
    res.end(JSON.stringify({ model: 'fixture:latest', message: batch.length ?
      { role: 'assistant', content: '', tool_calls: batch.map(action=>({function:action})) } :
      { role: 'assistant', content: 'Edição e teste finalizados.' }, prompt_eval_count: 150 }));
    } catch (error) { res.writeHead(400); res.end(String(error.stack)); }
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  process.env.OLLAMA_URL = 'http://127.0.0.1:' + server.address().port;
  process.env.LOCAL_MODEL = 'fixture';
  // Cada ação também coleta fingerprints Git no Windows; a suíte roda em paralelo.
  process.env.LOCAL_WORKER_TIMEOUT_MS = '90000';
  delete process.env.LOCAL_WORKER_JOB_ID;
  const moduleBytes = prefix => fs.readFile(new URL(prefix + 'localworker/worker-core.mjs', import.meta.url), 'utf8');
  const normalize = text => text.replace(/\r\n/g, '\n');
  assert.equal(normalize(await moduleBytes('../')), normalize(await moduleBytes('../src/')));
  const { runLocalAnalysis, updateModelReceipt, sampleLoadedModel } = await import('../localworker/worker-core.mjs');
  const receipt = { requested_model: null, reported_model: null, options_sent: null, loaded_model_sample: null };
  const events = [];
  const command = { id: 'validar', program: process.execPath, mode: 'read-only',
    args: ['-e', "require('node:assert/strict').equal(require('./soma.cjs')(2,3),5)"] };
  await runWorkerFixture(runLocalAnalysis, repo, 'Corrigir a soma e validar 2 + 3.', 'write', async event => {
    events.push(event);
    await updateModelReceipt(receipt, event);
  }, [command], true, ['soma.cjs'], false, 0, 8, { required_read_paths:['soma.cjs'], required_command_ids: ['validar'] });
  assert.ok(events.some(e=>e.tool==='run_command' && e.outcome==='rejected' && e.diagnostic.includes('stdin')));
  assert.equal(events.filter(e=>e.phase==='strategy_deferred').length,2);
  assert.equal(await fs.readFile(path.join(repo, 'soma.cjs'), 'utf8'), 'module.exports = (a, b) => a + b;\n');
  assert.ok(events.some(e => e.phase === 'completion_verified' && e.declared_changes_verified));
  assert.ok(events.some(e => e.phase === 'tool_result' && e.tool === 'run_authorized_command' && e.outcome === 'ok'));
  assert.deepEqual(events.filter(e => e.phase === 'ollama_request').map(e => e.options_sent), sent);
  assert.equal(receipt.requested_model, 'fixture');
  assert.equal(receipt.reported_model, 'fixture:latest');
  assert.equal(receipt.loaded_model_sample.digest, digest);
  assert.equal(receipt.loaded_model_sample.context_length, 32768);
  assert.equal(samples, 1);
  const lookup = models => sampleLoadedModel('fixture', async () => ({ models }));
  assert.equal((await lookup([{ name: 'other', digest }])).status, 'not_loaded');
  assert.equal((await lookup([{ name: 'fixture' }, { name: 'fixture:latest' }])).status, 'ambiguous');
  assert.equal((await lookup([{ name: 'fixture', digest: 'invalid' }])).digest, null);
  assert.equal((await sampleLoadedModel('fixture', () => { throw Error('indisponível'); })).status, 'unavailable');
  mechanical = true;
  await fs.writeFile(nested, 'MARCADOR_LOCAL_RAIZ');
  const contract = {finish_after_validation:true,required_read_paths:['soma.cjs'],required_command_ids:['validar']};
  const run = verifier => runWorkerFixture(runLocalAnalysis,repo,'Editar e validar a soma.','write',async()=>{},
    [verifier],true,['soma.cjs'],false,0,3,contract);
  const initial = 'module.exports = (a, b) => a - b;\n';
  await fs.writeFile(path.join(repo,'soma.cjs'),initial);
  await assert.rejects(run({...command,mode:'write'}),/verificador read-only/);
  assert.equal(editingCalls,0);
  const done = await run(command);
  assert.match(done,/Alvo validado: soma.cjs/);
  assert.match(done,/Comando validar; exit_code=0/);
  assert.equal(editingCalls,1,'leitura, verificação e recibo dispensam inferência');
  await fs.writeFile(path.join(repo,'soma.cjs'),initial);
  await assert.rejects(run({...command,args:['-e','process.exit(7)']}),/etapa obrigatória run_authorized_command falhou/);
  assert.match(await fs.readFile(path.join(repo,'soma.cjs'),'utf8'),/a \+ b/);
  assert.equal(editingCalls,2,'validação falha preserva a edição sem chamar o modelo de novo');
  partial=true;
  await fs.writeFile(path.join(repo,'soma.cjs'),initial+'// contexto\n'.repeat(308)+'// MARCADOR_FINAL\n');
  assert.match(await run(command),/exit_code=0/);
  assert.equal(editingCalls,4,'um trecho novo e uma decisão de edição');
  await fs.writeFile(path.join(repo,'soma.cjs'),initial);
  const creationEvents = [];
  const create = () => runWorkerFixture(runLocalAnalysis,repo,'Crie novo.cjs exportando 42.','write',async e=>creationEvents.push(e),
    [{...command,args:['-e',"require('node:assert/strict').equal(require('./novo.cjs'),42)"]}],true,['novo.cjs'],false,0,3,contract);
  creationCase = 'rogue';
  await assert.rejects(create(),/proposta de criação inválida/);
  creationCase = 'blocked';
  await assert.rejects(create(),/NEEDS_SUPERVISOR: Falta a assinatura/);
  await assert.rejects(fs.stat(path.join(repo,'novo.cjs')),{code:'ENOENT'});
  creationCase = 'create';
  creationEvents.length = 0;
  assert.match(await create(),/Comando validar; exit_code=0/);
  assert.deepEqual(creationEvents.filter(e=>e.phase==='tool_result').map(e=>[e.tool,e.outcome]),
    [['read_file','ok'],['write_file','ok'],['run_authorized_command','ok']]);
  assert.equal(creationEvents.filter(e=>e.phase==='ollama_request').length,1);
  await fs.unlink(path.join(repo,'novo.cjs'));
  const createBadge = () => runWorkerFixture(runLocalAnalysis,repo,'Criar módulo com a rota de CI.','write',async e=>creationEvents.push(e),
    [{...command,required_text:[badge],args:['-e', "require('node:assert/strict').equal(require('./novo.cjs'),'actions/workflows/qualidade.yml/badge.svg')"]}],
    true,['novo.cjs'],false,0,5,contract);
  creationCase = 'literal-repeat';
  creationEvents.length = 0;
  await assert.rejects(createBadge(), /mesmos literais após correção dirigida/);
  assert.equal(literalCalls,2);
  await assert.rejects(fs.stat(path.join(repo,'novo.cjs')),{code:'ENOENT'});
  creationCase = 'literal-repair';
  literalCalls = 0;
  creationEvents.length = 0;
  assert.match(await createBadge(), /exit_code=0/);
  assert.deepEqual(creationEvents.filter(e=>e.phase==='tool_result').map(e=>[e.tool,e.outcome]),
    [['read_file','ok'],['write_file','rejected'],['write_file','ok'],['run_authorized_command','ok']]);
  await fs.unlink(path.join(repo,'novo.cjs'));
  creationCase = 'race';
  await assert.rejects(create());
  assert.equal(await fs.readFile(path.join(repo,'novo.cjs'),'utf8'),'concurrent');
  testingDocument = true;
  await fs.writeFile(path.join(repo,'README.md'),'CI pendente');
  const eventsDoc = [];
  const checkBadge = {...command,required_text:[badge],args:['-e',
    "require('node:assert/strict').ok(require('node:fs').readFileSync('README.md','utf8').includes('actions/workflows/qualidade.yml/badge.svg'))",
    'MARCADOR_ARG_PRIVADO']};
  const resultDoc = await runWorkerFixture(runLocalAnalysis,repo,'Atualize o indicador de CI.','write',async e=>eventsDoc.push(e),
    [checkBadge],true,['README.md'],false,0,4,{...contract,required_read_paths:['README.md']});
  assert.match(resultDoc,/exit_code=0/);
  assert.deepEqual(eventsDoc.filter(e=>e.phase==='tool_result').map(e=>[e.tool,e.outcome]),
    [['read_file','ok'],['write_file','rejected'],['edit_file','ok'],['run_authorized_command','ok']]);
  assert.ok(sawGenericCommand);
  assert.equal(await sampleLoadedModel('https://invalid.example/', () => assert.fail()), null);
});
