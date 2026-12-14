import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { openSync, closeSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const checkout=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const powershell=path.join(process.env.SystemRoot??'','System32/WindowsPowerShell/v1.0/powershell.exe');
const root=await fs.mkdtemp(path.join(os.tmpdir(),'supervisor-rules-'));
try{
 const bundle=path.join(root,'pacote avulso'),source=path.join(bundle,'install.ps1');
 const resources=path.join(root,'dependencia');
 await fs.cp(path.join(checkout,'src'),bundle,{recursive:true});
 await fs.cp(path.join(checkout,'.ia.rules/resources/execution-role'),resources,{recursive:true});
 const base=path.join(root,'AGENTS.md'),override=path.join(root,'AGENTS.override.md'),worker=path.join(root,'must-not-install-worker');
 const start='<!-- LOCALWORKER_GLOBAL_START -->',end='<!-- LOCALWORKER_GLOBAL_END -->';
 await fs.writeFile(base,`Prefixo preservado\n${start}\nNorma antiga\n${end}\nSufixo preservado\n`);
 const run=(extra:string[]=[])=>spawnSync(powershell,['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File',source,'-GlobalRulesOnly','-GovernanceSource',resources,'-CodexHome',root,'-WorkerHome',worker,'-NodeExe',path.join(root,'missing-node.exe'),...extra],{encoding:'utf8',windowsHide:true});
 const original=await fs.readFile(path.join(resources,'worker.md'));
 await fs.writeFile(path.join(resources,'worker.md'),'incompatível');
 const rejected=run();assert.notEqual(rejected.status,0);assert.match(rejected.stderr,/Governanca incompativel/);
 assert.ok((await fs.readFile(base,'utf8')).includes('Norma antiga'));
 await fs.writeFile(path.join(resources,'worker.md'),original);
 const first=run();assert.equal(first.status,0,first.stderr);assert.equal(JSON.parse(first.stdout).status,'GLOBAL_RULES_INSTALLED');
 const text=await fs.readFile(base,'utf8');assert.ok(text.startsWith('Prefixo preservado\n'));assert.ok(text.endsWith('\nSufixo preservado\n'));
 assert.match(text,/local_analyze.*thread_id.*repoPath/);
 assert.match(text,/Não peça vinculação/);
 assert.match(text,/Não a execute como sondagem no terminal do chat/);
 assert.ok(text.includes('--load') && !text.includes('authorized_commands[].program'));assert.ok(!text.includes('Norma antiga'));
 const lock=JSON.parse(await fs.readFile(new URL('../localworker/governance.lock.json',import.meta.url),'utf8'));
 const installed=path.join(root,'governance','jcempro-agents',lock.revision);
 assert.ok(text.includes(installed));
 const entries=await fs.readdir(installed,{withFileTypes:true});
 assert.deepEqual(entries.filter(x=>x.isFile()).map(x=>x.name).sort(),Object.keys(lock.files).sort());
 const loader=path.join(installed,entries.find(x=>x.isDirectory() && x.name.startsWith('client-')).name,'governance.mjs');
 assert.ok(text.includes(loader));
 assert.equal(JSON.parse(first.stdout).loader,loader);assert.equal(JSON.parse(first.stdout).governance_dir,installed);
 const withoutHost=spawnSync(process.execPath,[loader,'--load',installed],{cwd:root,encoding:'utf8'});
 assert.equal(withoutHost.status,2);assert.equal(withoutHost.stdout,'');assert.match(withoutHost.stderr,/descritor 3 do anfitrião/);
 assert.match(withoutHost.stderr,/sem pedir vinculação/);
 const runId=randomUUID(), metadata=path.join(root,'launch.json');
 await fs.writeFile(metadata,JSON.stringify({version:1,runId,repoPath:root,autonomous:false,supervisor:{runId,threadId:randomUUID()}}));
 const fd=openSync(metadata,'r');
 try{
   const selected=spawnSync(process.execPath,[loader,'--load',installed],{cwd:root,stdio:['ignore','pipe','pipe',fd],encoding:'utf8'});
   assert.equal(selected.status,0,selected.stderr);
   const loaded=JSON.parse(selected.stdout);assert.equal(loaded.role,'SUPERVISOR');
   assert.deepEqual(loaded.modules,['shared.md','supervisor.md']);
 }finally{closeSync(fd);}
 await fs.writeFile(metadata,'{');
 const malformedFd=openSync(metadata,'r');
 try{
   const invalid=spawnSync(process.execPath,[loader,'--load',installed],{cwd:root,stdio:['ignore','pipe','pipe',malformedFd],encoding:'utf8'});
   assert.equal(invalid.status,2);assert.equal(invalid.stdout,'');assert.match(invalid.stderr,/JSON inválido/);
 }finally{closeSync(malformedFd);}
 const threadId=randomUUID();
 const event={hook_event_name:'SessionStart',source:'startup',session_id:threadId,cwd:root};
 const hook=(change:object={},args=[threadId,root,installed])=>spawnSync(process.execPath,
   [loader,'--session-start',...args],{cwd:root,input:JSON.stringify({...event,...change}),encoding:'utf8'});
 const expectedContext=(await Promise.all(['shared.md','supervisor.md'].map(async name=>
   (await fs.readFile(path.join(installed,name),'utf8')).replaceAll('\r\n','\n')))).join('\n\n');
 for(const source of ['startup','resume','clear','compact']){
   const reply=hook({source});assert.equal(reply.status,0,reply.stderr);
   assert.deepEqual(JSON.parse(reply.stdout),{hookSpecificOutput:{hookEventName:'SessionStart',additionalContext:expectedContext}});
 }
 for(const other of [{session_id:randomUUID()},{session_id:randomUUID(),cwd:os.tmpdir()},{source:'fork'}]){
   const reply=hook(other);assert.equal(reply.status,0);assert.equal(reply.stdout,'');
 }
 for(const invalid of [{hook_event_name:'SubagentStart'},{agent_id:'subagent'},{source:'unknown'},{cwd:os.tmpdir()},{dispatch:{}},{session_id:null}]){
   const reply=hook(invalid);assert.equal(reply.status,2);assert.equal(reply.stdout,'');
 }
 const wrongRoot=hook({},[threadId,os.tmpdir(),installed]);assert.equal(wrongRoot.status,2);assert.equal(wrongRoot.stdout,'');
 const files=await fs.readdir(root);assert.equal(run().status,0);assert.deepEqual(await fs.readdir(root),files);assert.equal(await fs.readFile(base,'utf8'),text);
 await assert.rejects(fs.stat(worker),{code:'ENOENT'});
 await fs.writeFile(override,'Override pessoal preservado\n');assert.equal(run().status,0);assert.equal(await fs.readFile(base,'utf8'),text);
 assert.ok((await fs.readFile(override,'utf8')).startsWith('Override pessoal preservado'));
 const overrideText=await fs.readFile(override,'utf8');assert.notEqual(run(['-SkipGlobalRules']).status,0);assert.equal(await fs.readFile(override,'utf8'),overrideText);
 await fs.writeFile(override,start+'\nBloco parcial');assert.notEqual(run().status,0);assert.equal(await fs.readFile(override,'utf8'),start+'\nBloco parcial');
 await fs.writeFile(override,end+'\n'+start);assert.notEqual(run().status,0);assert.equal(await fs.readFile(override,'utf8'),end+'\n'+start);
 await fs.writeFile(override,'Texto pessoal');await fs.writeFile(path.join(installed,'worker.md'),'alterado');
 assert.notEqual(run().status,0);assert.equal(await fs.readFile(override,'utf8'),'Texto pessoal');
 await fs.writeFile(path.join(installed,'supervisor.md'),'alterado');
 const corrupt=hook();assert.equal(corrupt.status,2);assert.equal(corrupt.stdout,'');assert.match(corrupt.stderr,/SHA-256/);
 console.log('PASS: PowerShell 5.1; regras isoladas, prefixo/sufixo, override, idempotencia, conflito e bloco parcial preservados; sem runtime');
}finally{
 const actual=await fs.realpath(root);assert.equal(path.dirname(actual).toLowerCase(),(await fs.realpath(os.tmpdir())).toLowerCase());
 await fs.rm(actual,{recursive:true,force:true});
}
