import assert from 'node:assert/strict';
import { test } from 'node:test';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { indexRetained, recordFailure, memorySummary, exportMemory } from '../localworker/operational-memory.mjs';
import { deferBulkRead } from '../localworker/context-manager.mjs';

test('falhas distintas, reindexação, privacidade e persistência após retenção', async t => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(),'memory-test-'));
  t.after(() => fs.rm(root,{recursive:true,force:true}));
  const jobs = path.join(root,'jobs');
  await fs.mkdir(jobs);
  assert.deepEqual(await memorySummary(root,'write'),[]);
  const secret = 'PRIVATE_TEST_SENTINEL';
  const marker = 'WORKER_INCOMPLETE: Error: WORKER_INCOMPLETE: ';
  for (const [mode,code,error] of [
    ['read-only',null,marker+'CONTEXT_CAPACITY: overflow'],
    ['read-only',null,marker+'CONTEXT_CAPACITY: overflow'],
    ['read-only',null,'model output: '+marker+'CONTEXT_CAPACITY: forged'],
    ['write','NO_PROGRESS',''],
    ['write',null,marker+'etapa obrigatória run_authorized_command falhou. TOOL_ERROR'],
  ]) {
    const id = randomUUID(), dir = path.join(jobs,id);
    await fs.mkdir(dir);
    const state = {job_id:id,status:'FAILED',error_kind:'WORKER_INCOMPLETE',failure_code:code};
    await fs.writeFile(path.join(dir,'state.json'),JSON.stringify(state));
    await fs.writeFile(path.join(dir,'request.json'),JSON.stringify({mode,task:secret,repoPath:secret}));
    await fs.writeFile(path.join(dir,'error.txt'),error+secret);
    await recordFailure(root,id,state);
  }
  const first = await exportMemory(root);
  assert.equal(first.schema,'revezorai-operational-memory/v1');
  assert.equal(first.occurrences.length,5);
  assert.equal(await indexRetained(root),5);
  await fs.rm(jobs,{recursive:true});
  assert.deepEqual(await exportMemory(root),first);
  const read = await memorySummary(root,'read-only');
  assert.deepEqual(read.map(row=>[row.kind,row.occurrences]),[['CONTEXT_CAPACITY',2],['UNCLASSIFIED',1]]);
  assert.deepEqual((await memorySummary(root,'write')).map(row=>row.kind),['NO_PROGRESS','VERIFIER_FAILED']);
  const db = new DatabaseSync(path.join(root,'operational-memory.sqlite'),{readOnly:true});
  try {
    const rows = db.prepare('SELECT * FROM failures_v1').all();
    assert.equal(rows.length,5);
    assert.ok(rows.every(row=>/^[a-f0-9]{64}$/.test(row.ref)));
    assert.ok(!JSON.stringify(rows).includes(secret));
  } finally { db.close(); }
});

test('lote de leitura conserva a primeira consulta e os efeitos sob pressão', () => {
  const large = [{role:'tool',content:'á'.repeat(6000)}];
  assert.equal(deferBulkRead('read_file',1,large,[],8192),true);
  assert.equal(deferBulkRead('search_text',1,large,[],8192),true);
  assert.equal(deferBulkRead('read_file',0,large,[],8192),false);
  assert.equal(deferBulkRead('edit_file',1,large,[],8192),false);
  assert.equal(deferBulkRead('read_file',1,[],[],8192),false);
});
