import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { execFile } from 'node:child_process';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { openGovernance } from '../localworker/governance.mjs';
import { scopeHashS4W } from '../localworker/delegation-policy.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const distribution = path.join(repo, '.ia.rules/resources/execution-role');
const exec = promisify(execFile);

test('o Supervisor guarda todos os módulos restauráveis do Worker',async()=>{
  const files=async (script,variable)=>{
    const source=await readFile(path.join(repo,'src',script),'utf8');
    const line=source.split(/\r?\n/).find(item=>item.trimStart().startsWith(variable));
    assert.ok(line);
    return [...line.matchAll(/'([^']+)'/g)].map(match=>match[1]).sort();
  };
  const install=await files('localworker/install.ps1','$files =');
  const recovery=await files('supervisor/install.ps1','$workerFilesS8R=');
  assert.ok(install.includes('worker-runner.mjs'));
  assert.deepEqual(recovery,install);
  for(const name of recovery.filter(f=>f.endsWith('.mjs'))){
    const code=await readFile(path.join(repo,'src/localworker',name),'utf8');
    for (const [,dependency] of code.matchAll(/(?:from\s+|import\(\s*)['"]\.\/([^'"]+\.mjs)['"]/g))
      assert.ok(recovery.includes(dependency),name+' depende de '+dependency);
  }
});

test('instalação dos módulos e contrato SessionStart do Desktop', { skip: process.platform !== 'win32' }, async () => {
  await exec(process.execPath, ['constructor/test-global-rules.mts'], { cwd: repo, windowsHide: true });
});

test('migração das configurações em Windows PowerShell 5.1', { skip: process.platform !== 'win32' }, async () => {
  const shell = path.join(process.env.SystemRoot, 'System32/WindowsPowerShell/v1.0/powershell.exe');
  await exec(shell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass',
    '-File', 'constructor/test-worker-config-invariant.ps1'], { cwd: repo, windowsHide: true });
});

test('instalação da fila exige os módulos do release qualificado', {skip:process.platform!=='win32'},async t=>{
  const temporary=await mkdtemp(path.join(os.tmpdir(),'queue-governance-'));
  t.after(()=>rm(temporary,{recursive:true,force:true}));
  const gate=path.join(temporary,'install-governance.ps1');
  const lockFile=path.join(temporary,'governance.lock.json');
  await cp(path.join(repo,'localworker/install-governance.ps1'),gate);
  const lock=JSON.parse(await readFile(path.join(repo,'localworker/governance.lock.json'),'utf8'));
  const verify=()=>exec('powershell.exe',['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',gate,'-CheckQueueContract'],{windowsHide:true});
  await writeFile(lockFile,JSON.stringify(lock));
  await verify();
  lock.files['supervisor.md']='0'.repeat(64);
  await writeFile(lockFile,JSON.stringify(lock));
  await assert.rejects(verify(),/Instalacao da fila bloqueada/);
});

test('seleção pela atribuição do host e leitura dos módulos oficiais', async () => {
  const runId = randomUUID(), threadId = randomUUID();
  const base = { version: 1, runId, repoPath: repo, autonomous: false };
  const host = openGovernance(distribution);
  for (const [assignment, role, modules] of [
    [{ autonomous: true }, 'SOBERANO', []],
    [{ supervisor: { runId, threadId } }, 'SUPERVISOR', ['shared.md', 'supervisor.md']],
    [{ dispatch: { runId, threadId, jobId: randomUUID() } }, 'LOCALWORKER', ['shared.md', 'worker.md']],
  ]) {
    const actual = host.rules({ ...base, ...assignment }, repo);
    assert.equal(actual.role, role);
    assert.deepEqual(actual.modules, modules);
    const expected = await Promise.all(modules.map(name => readFile(path.join(distribution, name), 'utf8')));
    assert.deepEqual(actual.rules, expected.map(value => value.replaceAll('\r\n', '\n')));
  }
  for (const invalid of [null, base, { ...base, autonomous: true, supervisor: { runId, threadId } },
    { ...base, dispatch: { runId: 'outro', threadId, jobId: randomUUID() } },
    { ...base, autonomous: true, repoPath: os.tmpdir() }]) {
    assert.throws(() => host.rules(invalid, repo), /Atribuição/);
  }
  const request = { repoPath: repo, thread_id: threadId, task: 'Fixture' };
  assert.equal(scopeHashS4W(request), scopeHashS4W({ ...request, mode: 'read-only', command_sequence: [] }));
  assert.notEqual(scopeHashS4W(request), scopeHashS4W({ ...request, task: 'Outro escopo' }));
});

test('dependência ausente ou alterada é recusada antes do uso', async t => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'governance-check-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  assert.throws(() => openGovernance(root), /WORKER_INFRA_ERROR.*route.js/);
  await cp(distribution, root, { recursive: true });
  await writeFile(path.join(root, 'operations.js'), 'throw Error("executado");');
  assert.throws(() => openGovernance(root).operations(), /SHA-256 divergente/);
  await writeFile(path.join(root, 'worker.md'), 'papel incorreto');
  const runId = randomUUID();
  assert.throws(() => openGovernance(root).rules({ version: 1, repoPath: repo, runId, autonomous: false,
    dispatch: { runId, jobId: randomUUID(), threadId: randomUUID() } }, repo), /SHA-256 divergente/);
});
