import { DatabaseSync } from 'node:sqlite';
import { createHash, randomUUID } from 'node:crypto';
import { spawn } from 'node:child_process';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { ROOT, JOBS, TERMINAL, activeJob, getState, jobDir, readJson, atomicJson, atomicText, setState,
  checkJobCapacity, checkQueuedWrite, withAdmission, DispatchRecoveryRequired } from './job-store.mjs';
import { withJobControl } from './job-control.mjs';
import { reviewSnapshotQ8S } from './supervisor-review.mjs';

const database = path.join(ROOT,'queue.sqlite');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
export const requestDigest = request => createHash('sha256').update(JSON.stringify(request)).digest('hex');

// O lock de escrita pertence à conexão. O SO o libera ao terminar o processo.
// Não bloqueie o event loop enquanto outro escritor aguarda I/O de arquivos.
export async function transactionAt(filename,action) {
  const db = new DatabaseSync(filename);
  const boundary = async sql => {
    const deadline = Date.now() + 15000;
    while (true) {
      try { db.exec(sql); return; }
      catch (error) {
        if ((error.errcode & 255) !== 5 || Date.now() >= deadline) throw error;
        await delay(40);
      }
    }
  };
  try {
    await boundary('BEGIN IMMEDIATE');
    const result = await action(db);
    // SQLite conserva a transação em SQLITE_BUSY no COMMIT. Repetir somente
    // a confirmação evita reexecutar os efeitos de filesystem da ação.
    await boundary('COMMIT');
    return result;
  } finally { db.close(); }
}

export function queueTransaction(action) {
  return transactionAt(database,db=>{
    db.exec(`CREATE TABLE IF NOT EXISTS entries (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, chat TEXT NOT NULL,
      client_id TEXT NOT NULL, fingerprint TEXT NOT NULL, body_hash TEXT, rank INTEGER NOT NULL,
      phase TEXT NOT NULL CHECK(phase IN ('waiting','reserved','terminal')), outcome TEXT,
      UNIQUE(chat,client_id));
      CREATE UNIQUE INDEX IF NOT EXISTS one_worker ON entries(phase) WHERE phase='reserved';
      CREATE TABLE IF NOT EXISTS replacements(old_id TEXT PRIMARY KEY,new_id TEXT NOT NULL)`);
    return action(db);
  });
}

export async function queueEntries(db) {
  const rows = [];
  for (const row of db.prepare("SELECT * FROM entries WHERE phase!='terminal' ORDER BY rank,seq").all()) {
    const state = await getState(row.id);
    if (state.job_id !== row.id) throw Error('Estado pertence a outro job da fila.');
    if (TERMINAL.has(state.status)) {
      db.prepare("UPDATE entries SET phase='terminal', outcome=? WHERE id=?").run(state.status,row.id);
      continue;
    }
    const request = await readJson(path.join(jobDir(row.id),'request.json'));
    if (request.queue_sequence !== row.seq || request.thread_id !== row.chat ||
        request.queue?.id !== row.client_id || requestDigest(request) !== row.body_hash ||
        state.queue_request_sha256 !== row.body_hash)
      throw Error('Integridade da origem ou pedido da fila divergente.');
    rows.push({row,request,state});
  }
  validateOrder(rows);
  return rows;
}

function validateOrder(entries) {
  const last = new Map();
  const ranks = new Set();
  const remaining = new Set(entries.map(entry => entry.row.id));
  for (const [index,{row,request}] of entries.entries()) {
    if (!Number.isSafeInteger(row.rank) || row.rank<1 || ranks.has(row.rank) || index>0 && row.phase==='reserved')
      throw Error('Ordem inválida: posição duplicada, inválida ou alterada depois da reserva.');
    ranks.add(row.rank);
    if (row.seq <= (last.get(row.chat) ?? 0) || (request.queue.after ?? []).some(id => remaining.has(id)))
      throw Error('Ordem inválida: preserve a sequência do chat e suas dependências.');
    last.set(row.chat,row.seq);
    remaining.delete(row.id);
  }
}

export async function queueSnapshot() {
  return queueTransaction(async db => {
    const entries = await queueEntries(db);
    const view = ({row,request,state}) => ({id:row.id,sequence:row.seq,chat:row.chat,
      project:request.repoPath,repository:request.git_root ?? request.repoPath,task:request.task,
      status:state.status,phase:row.phase,after:request.queue.after ?? []});
    const active = await activeJob();
    const current = entries.find(entry=>entry.row.phase==='reserved');
    let executing = current ? view(current) : null;
    if (!executing && active) {
      const request = await readJson(path.join(jobDir(active),'request.json'));
      executing = {id:active,chat:request.thread_id,project:request.repoPath,repository:request.git_root ?? request.repoPath,
        task:request.task,status:(await getState(active)).status};
    }
    return {active:executing,waiting:entries.filter(entry=>entry.row.phase==='waiting').map(view)};
  });
}

export async function swapPending(id,neighbor) {
  return queueTransaction(async db => {
    const all = await queueEntries(db);
    const waiting = all.filter(entry=>entry.row.phase==='waiting');
    const a = waiting.findIndex(entry=>entry.row.id===id);
    const b = waiting.findIndex(entry=>entry.row.id===neighbor);
    if (a < 0 || b < 0 || Math.abs(a-b)!==1) throw Error('A fila mudou. Atualize as posições.');
    const first = waiting[a], second = waiting[b];
    [waiting[a],waiting[b]] = [second,first];
    validateOrder([...all.filter(entry=>entry.row.phase==='reserved'),...waiting]);
    const update = db.prepare('UPDATE entries SET rank=? WHERE id=?');
    update.run(second.row.rank,first.row.id);
    update.run(first.row.rank,second.row.id);
    return {moved:id};
  });
}

export async function hasQueue() {
  try { await fs.access(database); return true; }
  catch (error) { if (error.code==='ENOENT') return false; throw error; }
}

export async function enqueue(request) {
  await fs.mkdir(JOBS,{recursive:true});
  return queueTransaction(async db => withAdmission(async () => {
    const {thread_id:chat,queue} = request;
    const fingerprint = requestDigest({...request,continuity:request.continuity?.originTurnId ?? null});
    const prior = db.prepare('SELECT * FROM entries WHERE chat=? AND client_id=?').get(chat,queue.id);
    if (prior) {
      if (fingerprint!==prior.fingerprint) throw new DispatchRecoveryRequired('A chave de atribuição já identifica outro pedido.');
      return {job_id:prior.id,status:prior.outcome ?? (await getState(prior.id)).status,reused:true};
    }
    await checkJobCapacity();
    const entries = await queueEntries(db);
    const active = await activeJob();
    const outstanding = entries.map(({row,request})=>({id:row.id,repo:request.git_root ?? request.repoPath}));
    if (active && !outstanding.some(item=>item.id===active)) {
      const legacy = await readJson(path.join(jobDir(active),'request.json'));
      outstanding.push({id:active,repo:legacy.git_root ?? legacy.repoPath});
    }
    const after = queue.after ?? [];
    for (const dependency of after) {
      const predecessor = await getState(dependency);
      if (predecessor.status!=='COMPLETED' || !(await reviewSnapshotQ8S(dependency)).assessment)
        throw new DispatchRecoveryRequired('Aguarde a conclusão, revisão e aceite explícito do predecessor antes de atribuir trabalho dependente.');
    }
    if (outstanding.some(item=>!path.relative(item.repo,request.git_root ?? request.repoPath)) &&
        !queue.independence?.trim()) throw new DispatchRecoveryRequired('Aguarde o aceite ou justifique a independência técnica no mesmo repositório.');
    const id = randomUUID();
    for (const oldId of queue.replaces ?? []) {
      const previous = await readJson(path.join(jobDir(oldId),'request.json'));
      const state = await getState(oldId);
      if (!previous.queue || previous.thread_id!==chat || path.relative(previous.repoPath,request.repoPath) ||
          state.status!=='CANCELLED' || state.cancelled_from!=='waiting')
        throw new DispatchRecoveryRequired('A consolidação exige cancelamento confirmado de pendência própria nesta raiz.');
      if (!request.task.includes(previous.task)) throw new DispatchRecoveryRequired('Inclua os requisitos do pedido cancelado no escopo consolidado.');
      if (db.prepare('SELECT 1 FROM replacements WHERE old_id=?').get(oldId))
        throw new DispatchRecoveryRequired('A pendência já foi consolidada em outro pedido.');
      db.prepare('INSERT INTO replacements(old_id,new_id) VALUES(?,?)').run(oldId,id);
    }
    const row = db.prepare("INSERT INTO entries(id,chat,client_id,fingerprint,rank,phase) VALUES(?,?,?,?,0,'waiting')").run(id,chat,queue.id,fingerprint);
    const seq = Number(row.lastInsertRowid);
    db.prepare('UPDATE entries SET rank=? WHERE seq=?').run(seq,seq);
    const previous = db.prepare('SELECT id FROM entries WHERE chat=? AND seq<? ORDER BY seq DESC LIMIT 1').get(chat,seq);
    const stored = {...request,dispatch_progress_version:1,queue_sequence:seq,queue_previous:previous?.id ?? null};
    const bodyHash = requestDigest(stored);
    db.prepare('UPDATE entries SET body_hash=? WHERE id=?').run(bodyHash,id);
    const dir = jobDir(id);
    await fs.mkdir(dir);
    await atomicJson(path.join(dir,'request.json'),stored);
    await atomicJson(path.join(dir,'delivery.json'),{status:'PENDING'});
    await setState(id,{job_id:id,status:'QUEUED',phase:'waiting',queue_request_sha256:bodyHash,
      created_at:new Date().toISOString(),pid:null,heartbeat_at:null});
    await atomicJson(path.join(dir,'dispatch.json'),{job_id:id,status:'QUEUED'});
    const pointer = path.join(ROOT,'handoffs',chat+'.json');
    const old = await readJson(pointer).catch(error=>{if(error.code!=='ENOENT') throw error;return {};});
    await atomicJson(pointer,{...old,job_id:id,turn_id:request.continuity?.originTurnId ?? null});
    return {job_id:id,status:'QUEUED'};
  }));
}

async function failBeforeStart(id,state,kind,reason) {
  await atomicText(path.join(jobDir(id),'error.txt'),kind+': '+reason+'\nNenhuma ação do Worker iniciada.\n');
  await setState(id,{...state,status:'FAILED',phase:'failed',error_kind:kind,completed_at:new Date().toISOString()});
}

// A reserva é persistida antes do spawn. Uma reserva interrompida segue a
// reconciliação de órfãos existente, nunca um segundo spawn do mesmo pedido.
export async function promoteNext() {
  if (!await hasQueue()) return;
  const selected = await queueTransaction(async db => {
    const entries = await queueEntries(db);
    if (!entries.length || entries.some(entry=>entry.row.phase==='reserved')) return;
    const {row,request,state} = entries[0];
    return withJobControl(row.id,async () =>
      withAdmission(async () => {
        if (await activeJob()) return;
        if ((await getState(row.id)).status!=='QUEUED') return;
        if (request.queue_previous) {
          const last=db.prepare('SELECT phase,outcome FROM entries WHERE chat=? AND id=? AND seq<?')
            .get(row.chat,request.queue_previous,row.seq);
          const state=await getState(request.queue_previous).catch(error=>{if(error.code!=='ENOENT') throw error;return null;});
          if (last?.phase!=='terminal' || !TERMINAL.has(last.outcome) || (state && state.status!==last.outcome))
            throw Error('Ordem inválida: predecessor do chat sem término confirmado.');
        }
        for (const id of request.queue.after ?? []) {
          const predecessor = db.prepare('SELECT outcome FROM entries WHERE id=?').get(id);
          const outcome = predecessor?.outcome ?? (await getState(id).catch(()=>({status:'INDETERMINADO'}))).status;
          if (outcome!=='COMPLETED') {
            await failBeforeStart(row.id,state,'NEEDS_SUPERVISOR','Dependência '+id+' terminou em '+outcome);
            return;
          }
        }
        try { await checkQueuedWrite(request,row.id); }
        catch (error) {
          await failBeforeStart(row.id,state,error instanceof DispatchRecoveryRequired?'NEEDS_SUPERVISOR':'WORKER_INFRA_ERROR',String(error.message));
          return;
        }
        db.prepare("UPDATE entries SET phase='reserved' WHERE id=?").run(row.id);
        await atomicJson(path.join(ROOT,'active.json'),{job_id:row.id});
        await setState(row.id,{...state,phase:'reserved',heartbeat_at:new Date().toISOString()});
        return row.id;
      }));
  });
  if (typeof selected !== 'string') return;
  return launchReserved(selected);
}

export async function launchReserved(selected) {
  let log;
  try {
    log = await fs.open(path.join(jobDir(selected),'runner-stderr.log'),'a');
    const child = spawn(process.execPath,[path.join(ROOT,'worker-runner.mjs'),selected],
      {cwd:ROOT,detached:true,windowsHide:true,stdio:['ignore','ignore',log.fd]});
    await new Promise((resolve,reject)=>{child.once('spawn',resolve);child.once('error',reject);});
    child.unref();
  } catch (error) {
    await withJobControl(selected,async()=>{
      const state = await getState(selected);
      if (state.status==='QUEUED') await failBeforeStart(selected,state,'WORKER_INFRA_ERROR',String(error.message));
    });
  } finally { await log?.close(); }
}

export async function verifyReservation(id,request) {
  if (await activeJob()!==id) throw Error('Executor sem reserva exclusiva para este job.');
  if (!await hasQueue()) {
    if (request?.queue || (await getState(id)).queue_request_sha256) throw Error('Índice da fila ausente; pedido preservado.');
    return;
  }
  return queueTransaction(async db=>{
    const entries = await queueEntries(db);
    if (!request?.queue && !db.prepare('SELECT 1 FROM entries WHERE id=?').get(id)) {
      if ((await getState(id)).queue_request_sha256 || entries.some(entry=>entry.row.phase==='reserved'))
        throw Error('Reserva da fila ausente ou concorrente.');
      return;
    }
    if (entries[0]?.row.id!==id || entries[0].row.phase!=='reserved' || await activeJob()!==id)
      throw Error('Executor sem reserva exclusiva na sequência verificada.');
    if (request && requestDigest(request)!==entries[0].row.body_hash) throw Error('Pedido carregado diverge da reserva confirmada.');
  });
}

export async function confirmedWaiting(id) {
  if (!await hasQueue()) return false;
  return queueTransaction(db=>Boolean(db.prepare('SELECT 1 FROM entries WHERE id=?').get(id)));
}

// A retenção pode remover os artefatos depois que o resultado ficou gravado
// na fila para idempotência e verificação de dependências.
export function outcomePersisted(id) {
  const db = new DatabaseSync(database,{readOnly:true});
  try { return Boolean(db.prepare("SELECT 1 FROM entries WHERE id=? AND phase='terminal'").get(id)); }
  finally { db.close(); }
}
