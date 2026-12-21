// O processo agendado roda da cópia Git. Não importa o Worker em uso.
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync,spawnSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import {DatabaseSync} from 'node:sqlite';

const source=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const pinned=path.basename(path.dirname(source))==='revezor-maintenance';
const root=pinned?path.resolve(source,'../../..'):source;
const base=path.join(root,'.git','revezor-maintenance');
const pending=path.join(base,'pending'), receipts=path.join(base,'receipts');
const uuid=/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i;
const revision=/^[0-9a-f]{40}$/;
const paths=['src',':(exclude)src/README.md',':(exclude)src/supervisor/README.md'];
const shell=path.join(process.env.SystemRoot??'C:\\Windows','System32','WindowsPowerShell','v1.0','powershell.exe');
const ps=['-NoProfile','-NonInteractive','-ExecutionPolicy','Bypass','-File'];
const options={cwd:root,windowsHide:true,timeout:30000,maxBuffer:32*1024*1024};
const git=(...args)=>execFileSync('git',args,{...options,encoding:'utf8'}).trim();
const read=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
function requireTrue(value,message){if(!value)throw Error(message)}
function atomic(file,value){
  const temp=file+'.'+randomUUID()+'.tmp';
  const fd=fs.openSync(temp,'wx',0o600);
  try{fs.writeFileSync(fd,JSON.stringify(value));fs.fsyncSync(fd)}finally{fs.closeSync(fd)}
  fs.renameSync(temp,file);
}
const same=(a,b)=>path.relative(a,b)==='';
function dir(name){
  fs.mkdirSync(name,{recursive:true});
  requireTrue(same(fs.realpathSync(name),name),'Diretório redirecionado');
}
function equivalent(a,b){
  if(!revision.test(a)||!revision.test(b))return false;
  const result=spawnSync('git',['diff','--quiet',a,b,'--',...paths],options);
  requireTrue([0,1].includes(result.status),'Comparação Git indisponível');
  return result.status===0;
}
function installed(){
  const r=spawnSync('git',['config','--local','--get','localworker.installedCommit'],{...options,encoding:'utf8'});
  if(r.status===1)return '';
  requireTrue(r.status===0 && revision.test(r.stdout.trim()),'Recibo Git inválido');
  return r.stdout.trim();
}

// Extrai apenas blobs rastreados, sem checkout, hooks, links, configuração ou arquivos locais.
export function snapshot(repo,rev,dest){
  requireTrue(revision.test(rev),'Revisão inválida');
  const opt={...options,cwd:repo};
  const list=execFileSync('git',['ls-tree','-rz',rev,'--','src','scripts/maintenance.mjs','scripts/install-in-use.ps1',
    'scripts/register-maintenance.ps1','constructor/supervisor-installation-tasks.ps1','.ia.rules/resources/execution-role'],opt)
    .toString().split('\0').filter(Boolean).map(line=>{
      const m=/^100(?:644|755) blob ([a-f0-9]{40})\t([a-zA-Z0-9_./-]+)$/.exec(line);
      requireTrue(m && !m[2].split('/').includes('..')&&!path.isAbsolute(m[2]),'Entrada de distribuição inválida');
      return {id:m[1],name:m[2]};
    });
  requireTrue(list.some(x=>x.name==='scripts/maintenance.mjs')&&list.some(x=>x.name==='src/install.ps1'),'Pacote ausente');
  const blobs=execFileSync('git',['cat-file','--batch'],{...opt,input:list.map(x=>x.id+'\n').join('')});
  dir(dest);
  let pos=0;
  for(const {id,name} of list){
    const eol=blobs.indexOf(10,pos), header=blobs.toString('ascii',pos,eol).split(' ');
    requireTrue(header[0]===id&&header[1]==='blob','Blob inválido');
    const bytes=blobs.subarray(eol+1,eol+1+Number(header[2]));
    requireTrue(createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex')===id,'Blob divergente');
    pos=eol+2+bytes.length;
    const file=path.join(dest,name);
    dir(path.dirname(file));
    try{fs.writeFileSync(file,bytes,{flag:'wx'})}
    catch(e){
      if(e.code!=='EEXIST'||!same(fs.realpathSync(file),file)||!fs.readFileSync(file).equals(bytes))throw e;
    }
  }
}
function getTurn(home,id){
  requireTrue(uuid.test(id),'Chat inválido');
  const db=new DatabaseSync(path.join(home,'thread_history_1.sqlite'),{readOnly:true});
  try{return db.prepare('SELECT turn_id,status FROM thread_turns WHERE thread_id=? ORDER BY started_at DESC,rollout_ordinal DESC LIMIT 1').get(id)}
  finally{db.close()}
}
export function decision(reason,turn,ready){
  if(reason || !turn || !['completed','inProgress'].includes(turn.status))return 'PAUSED';
  if(turn.status==='inProgress'||!ready)return 'WAITING';
  return 'SEND';
}
function bound(worker){
  const cfg=read(path.join(worker,'config.json'));
  requireTrue(same(cfg.maintenance_repo,root)&&cfg.maintenance_id===fs.readFileSync(path.join(root,'.localworker-maintenance-id'),'utf8').trim(),'Fonte não vinculada');
  return cfg;
}
function stateOf(worker,id){
  requireTrue(uuid.test(id),'Job inválido');
  const s=read(path.join(worker,'jobs',id,'state.json'));
  requireTrue(s.job_id===id,'Job divergente');
  return s;
}
const terminal=s=>['FAILED','COMPLETED','CANCELLED'].includes(s.status);
function idle(worker){
  const file=path.join(worker,'active.json');
  if(!fs.existsSync(file))return true;
  const id=read(file).job_id;
  return id===null || terminal(stateOf(worker,id));
}
function serviceReady(worker){
  const descriptor=read(path.join(worker,'monitor.json'));
  requireTrue(Number.isInteger(descriptor.port)&&descriptor.port>0&&descriptor.port<=65535&&/^[a-f0-9]{64}$/.test(descriptor.token),'Monitor indisponível');
  return fetch('http://127.0.0.1:'+descriptor.port+'/health?token='+descriptor.token,{redirect:'error',signal:AbortSignal.timeout(2500)})
    .then(async r=>r.ok && await r.text()==='ok');
}
function finish(file,record,status,extra={}){
  atomic(path.join(receipts,path.basename(file)),{...record,status,...extra,finished:new Date().toISOString()});
  fs.unlinkSync(file);
}
export function sendOnce(file,record,send){
  if(record.sending)return 'AMBIGUOUS';
  const claim=path.join(path.dirname(file),'..','receipts',path.basename(file)+'.claim');
  try{fs.closeSync(fs.openSync(claim,'wx',0o600))}
  catch(error){if(error.code==='EEXIST')return 'AMBIGUOUS';throw error}
  record.sending=true;
  atomic(file,record);
  const result=send();
  return result.status===0 && !result.stderr?.trim()?'SENT':'AMBIGUOUS';
}

async function inspectWait(file,r,worker){
  const home=r.home;
  if(r.kind==='ready' && !same(path.dirname(bound(worker).codex_config),home))throw Error('Cliente divergente');
  requireTrue(uuid.test(r.thread)&&same(r.root,root),'Destino de espera inválido');
  if(r.sending)return finish(file,r,'AMBIGUOUS');
  let ready=false;
  if(r.kind==='install')ready=equivalent(installed(),git('rev-parse','HEAD'));
  if(r.kind==='idle')ready=idle(worker);
  if(r.kind==='ready')ready=await serviceReady(worker);
  if(r.kind==='chat'){
    const other=getTurn(home,r.target);
    if(!other || other.turn_id!==r.turn || !['completed','inProgress'].includes(other.status))return finish(file,r,'SUPERSEDED');
    ready=other.status==='completed';
  }
  if(r.kind==='job'){
    const s=stateOf(worker,r.target);
    if(s.status==='CANCELLED')return finish(file,r,'CANCELLED');
    const review=path.join(worker,'jobs',r.target,'supervisor-review.json');
    if(fs.existsSync(review)&&Object.values(read(review).receipts).some((x    )=>x.revisions?.length))
      return finish(file,r,'REVIEWED');
    ready=terminal(s);
  }
  if(!ready)return;
  const continuity=await import('../src/localworker/continuity.mjs');
  const check=async()=>{
    const observation=await continuity.observeContinuityU6C();
    const turn=continuity.latestContinuityTurnU6C(home,r.thread,root);
    return decision(continuity.callbackReasonU6C(r.lease,observation,turn),turn,true);
  };
  for(let i=0;i<2;i++){
    const status=await check();
    if(status==='WAITING')return;
    if(status!=='SEND')return finish(file,r,status);
  }
  const cfg=bound(worker);
  requireTrue(same(path.dirname(cfg.codex_config),home),'Conta local divergente');
  requireTrue(path.basename(cfg.codex_command).toLowerCase()==='codex.exe'&&fs.existsSync(cfg.codex_command),'CLI indisponível');
  const status=sendOnce(file,r,()=>spawnSync(cfg.codex_command,['queue','--resume','-C',root,'--thread',r.thread,
    '--message','Retome a manutenção nesta fonte a partir do pedido original. A condição local '+r.kind+' da espera '+r.id+' foi satisfeita. Confira o recibo com node scripts/maintenance.mjs status. Preserve efeitos, autorizações e revisões. Não repita jobs.'],
    {...options,encoding:'utf8',timeout:60000,env:{...process.env,CODEX_HOME:home}}));
  finish(file,r,status);
}
function install(file,r,worker){
  requireTrue(revision.test(r.rev),'Revisão de instalação inválida');
  if(!equivalent(r.rev,git('rev-parse','HEAD')))return finish(file,r,'SUPERSEDED');
  if(equivalent(r.rev,installed()))return finish(file,r,'INSTALLED');
  if(!idle(worker))return;
  const dest=path.join(base,r.rev);
  snapshot(root,r.rev,dest);
  const result=spawnSync(shell,[...ps,path.join(dest,'scripts/install-in-use.ps1'),'-Revision',r.rev,'-WorkerHome',worker],
    {...options,encoding:'utf8',timeout:3900000});
  fs.writeFileSync(path.join(receipts,r.rev+'.log'),String(result.stdout||'')+String(result.stderr||''));
  requireTrue(result.status===0&&equivalent(r.rev,installed()),'Instalação pendente. Consulte o log da revisão.');
  finish(file,r,'INSTALLED');
}
function arm(dest){
  const program=path.join(dest,'scripts/register-maintenance.ps1');
  execFileSync(shell,[...ps,program,'-NodeExe',process.execPath],options);
}
async function main(){
  const [op,kind,target]=process.argv.slice(2);
  requireTrue(!process.env.LOCAL_WORKER_JOB_ID,'A espera de manutenção é exclusiva do Supervisor da fonte.');
  requireTrue(same(git('rev-parse','--show-toplevel'),root)&&same(git('rev-parse','--absolute-git-dir'),path.join(root,'.git')),'Raiz inesperada');
  dir(base);dir(pending);dir(receipts);
  const worker=path.resolve(git('config','--local','--get','localworker.installRoot'));
  const files=folder=>fs.readdirSync(folder).filter(f=>/^[0-9a-f-]+\.json$/.test(f)).map(f=>path.join(folder,f));
  if(op==='status'){
    const summary=file=>{
      const r=read(file);
      return {id:r.id,kind:r.kind,rev:r.rev,status:r.status??'WAITING',reason:r.reason,finished:r.finished};
    };
    console.log(JSON.stringify({installed:installed(),pending:files(pending).map(summary),
      recent:files(receipts).map(summary).sort((a,b)=>b.finished.localeCompare(a.finished)).slice(0,8)}));
    return;
  }
  if(op==='tick'){
    requireTrue(pinned,'Execução agendada requer pacote fixado');
    const events=files(pending).sort((a,b)=>b.length-a.length);
    for(const file of events){
      const r=read(file);
      if(fs.existsSync(path.join(receipts,path.basename(file)))){fs.unlinkSync(file);continue}
      if(r.retryAt>Date.now())continue;
      try{
        if(r.kind==='deploy')install(file,r,worker);
        else await inspectWait(file,r,worker);
      }catch(e){
        r.failures=(r.failures||0)+1;
        r.retryAt=Date.now()+Math.min(900000,60000*2**Math.min(4,r.failures-1));
        r.reason=String(e.message).slice(0,200);
        if(fs.existsSync(file))atomic(file,r);
      }
    }
    return;
  }
  requireTrue(['enable','publish','wait'].includes(op),'Use enable, publish, status ou wait install|idle|ready|job <id>|chat <id>');
  const rev=git('rev-parse','HEAD');
  requireTrue(git('rev-parse','@{upstream}')===rev,'Revisão sem publicação confirmada');
  if(op==='publish'&&equivalent(rev,installed()))return;
  const dest=path.join(base,rev);
  snapshot(root,rev,dest);
  if(op==='enable'){
    bound(worker);
    arm(dest);
    console.log('MAINTENANCE_ENABLED '+rev);
    return;
  }
  let r    ={kind:'deploy',rev,id:rev,created:new Date().toISOString()};
  if(op==='wait'){
    const thread=process.env.CODEX_THREAD_ID;
    const home=path.resolve(process.env.CODEX_HOME || path.join(os.homedir(),'.codex'));
    if(kind!=='ready')requireTrue(same(path.dirname(bound(worker).codex_config),home),'Cliente divergente');
    requireTrue(uuid.test(thread??'')&&['install','idle','ready','job','chat'].includes(kind),'Origem ou condição inválida');
    const c=await import(pathToFileURL(path.join(dest,'src/localworker/continuity.mjs')).href);
    const lease=await c.captureContinuityU6C({thread_id:thread,repoPath:root},home);
    const turn=c.latestContinuityTurnU6C(home,thread,root);
    requireTrue(lease.desktopInstance && lease.bootId && turn?.id===lease.originTurnId && turn?.status==='inProgress','Turno ativo não confirmado');
    const id=createHash('sha256').update(JSON.stringify([root,thread,turn.id])).digest('hex');
    r={kind,rev,id,thread,root,home,lease,created:r.created};
    if(kind==='chat'){
      requireTrue(target!==thread,'Não aguardar o próprio turno');
      const other=getTurn(home,target);
      requireTrue(other?.status==='inProgress','O outro chat não possui turno em curso');
      Object.assign(r,{target,turn:other.turn_id});
    } else if(kind==='job'){
      requireTrue(!terminal(stateOf(worker,target)),'Job já encerrado');
      requireTrue(read(path.join(worker,'jobs',target,'request.json')).thread_id!==thread,'Job deste chat já possui callback próprio');
      r.target=target;
    }
    requireTrue(!fs.existsSync(path.join(receipts,id+'.json')),'Espera já tratada');
  }
  if(op==='publish'){
    bound(worker);
    const prior=path.join(receipts,r.id+'.json');
    if(fs.existsSync(prior))fs.renameSync(prior,prior+'.'+randomUUID()+'.previous');
  }
  const file=path.join(pending,r.id+'.json');
  if(!fs.existsSync(file))atomic(file,r);
  else requireTrue(read(file).kind===r.kind&&read(file).target===r.target,'Já existe outra espera para este turno');
  arm(dest);
  console.log('MAINTENANCE_PENDING '+r.kind+' '+r.id);
}
if(process.argv[1] && same(process.argv[1],fileURLToPath(import.meta.url)))await main();
