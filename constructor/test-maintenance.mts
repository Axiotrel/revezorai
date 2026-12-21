import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {snapshot,decision,sendOnce} from '../scripts/maintenance.mjs';

function temporary(t){
  const parent=fs.realpathSync('constructor');
  const dir=fs.mkdtempSync(path.join(parent,'.maintenance-test-'));
  t.after(()=>{
    assert.equal(path.dirname(fs.realpathSync(dir)),parent);
    fs.rmSync(dir,{recursive:true,force:true,maxRetries:6,retryDelay:150});
  });
  return dir;
}
test('pacote da fonte independe do checkout em edição e recusa uma cópia divergente',t=>{
  const repo=temporary(t);
  const git=(...args)=>execFileSync('git',args,{cwd:repo,windowsHide:true,encoding:'utf8'}).trim();
  git('init','-q');
  fs.mkdirSync(path.join(repo,'src'));
  fs.mkdirSync(path.join(repo,'scripts'));
  const src=path.join(repo,'src','install.ps1');
  fs.writeFileSync(src,'valor publicado');
  fs.writeFileSync(path.join(repo,'scripts','maintenance.mjs'),'// pacote');
  fs.writeFileSync(path.join(repo,'privado.txt'),'não copiar');
  git('add','.');
  git('-c','user.email=fixture@example.invalid','-c','user.name=Fixture','commit','-qm','base');
  const rev=git('rev-parse','HEAD');
  const dest=path.join(repo,'.git','revezor-maintenance',rev);
  fs.writeFileSync(src,'nova edição');
  snapshot(repo,rev,dest);
  const copy=path.join(dest,'src','install.ps1');
  assert.equal(fs.readFileSync(copy,'utf8'),'valor publicado');
  assert.equal(fs.existsSync(path.join(dest,'privado.txt')),false);
  snapshot(repo,rev,dest);
  fs.writeFileSync(copy,'divergente');
  assert.throws(()=>snapshot(repo,rev,dest));
  assert.equal(fs.readFileSync(src,'utf8'),'nova edição');
});
test('a conclusão só autoriza o mesmo turno concluído e a condição comprovada',()=>{
  for(const status of ['interrupted','failed','unknown'])assert.equal(decision(null,{status},true),'PAUSED');
  for(const reason of ['NEWER_TURN_SUPERSEDES_CALLBACK','OS_SESSION_CHANGED','DESKTOP_INSTANCE_CHANGED'])
    assert.equal(decision(reason,{status:'completed'},true),'PAUSED');
  assert.equal(decision(null,{status:'completed'},false),'WAITING');
  assert.equal(decision(null,{status:'inProgress'},true),'WAITING');
  assert.equal(decision(null,{status:'completed'},true),'SEND');
});
test('marcação prévia conserva envio incerto após queda e impede repetição',t=>{
  const folder=temporary(t);
  fs.mkdirSync(path.join(folder,'pending'));
  fs.mkdirSync(path.join(folder,'receipts'));
  const file=path.join(folder,'pending','wait.json');
  let sent=0;
  assert.throws(()=>sendOnce(file,{},()=>{sent++;throw Error('encerramento');}));
  assert.equal(sendOnce(file,JSON.parse(fs.readFileSync(file,'utf8')),()=>sent++),'AMBIGUOUS');
  assert.equal(sendOnce(file,{},()=>sent++),'AMBIGUOUS');
  assert.equal(sent,1);
});
