import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Only typed states and runtime-owned message prefixes can select a lesson.
// No command output, paths, model text, account or chat IDs enter this index.
export const lessons = Object.freeze({
  CONTEXT_CAPACITY: ['A janela não comportou a evidência.', 'Dimensione as leituras locais; selecione trechos e preserve checkpoints.', 'test-context-manager.mjs'],
  NO_PROGRESS: ['A guarda interrompeu ações sem progresso.', 'Retome a partir da evidência obtida; delimite a decisão restante.', 'test-progress-guard.mjs'],
  VERIFIER_FAILED: ['O verificador obrigatório falhou.', 'Inspecione a edição preservada e o critério independente antes de corrigir.', 'test-handoff.mjs'],
  NEEDS_SUPERVISOR: ['O runtime solicitou decisão.', 'Resolva o impedimento registrado antes de outro efeito.', 'test-hybrid-runtime.mts'],
  RUNNER_LOST: ['Runner ausente sem retomada segura.', 'Concilie o checkpoint e qualquer efeito parcial antes de outra unidade.', 'test-autonomous-recovery.mjs'],
  OLLAMA_OFFLINE: ['Conexão recusada pelo servidor local.', 'Verifique o recibo de recuperação do serviço e os limites de recurso.', 'test-ollama-restart-live.mjs'],
  EMPTY: ['Modelo sem resposta final.', 'Reutilize as evidências e restrinja a decisão ao saldo.', 'test-autonomous-recovery.mjs'],
  SEQUENCE: ['Comando determinístico falhou.', 'Inspecione o recibo da etapa e preserve comandos já concluídos.', 'test-deterministic-output-preservation.mjs'],
  NO_DIFF: ['Mudança obrigatória ausente.', 'Confira a linha de base e os caminhos realmente alterados.', 'test-diff-facts.mts'],
  WORKER_INFRA_ERROR: ['O provedor registrou falha de infraestrutura.', 'Confira o estágio e o ambiente no diagnóstico local.', 'test-command-error.mjs'],
  UNCLASSIFIED: ['Falha terminal sem causa específica confirmada.', 'Consulte a evidência local antes de atribuir causa.', 'test-operational-memory.mjs'],
});
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const hash = text => createHash('sha256').update(text).digest('hex');
const memoryFile = root => path.join(root, 'operational-memory.sqlite');
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
async function prefix(file) {
  let handle;
  try {
    handle = await fs.open(file, 'r');
    const bytes = Buffer.alloc(384);
    const result = await handle.read(bytes);
    return bytes.toString('utf8', 0, result.bytesRead);
  } catch (error) { if (error.code !== 'ENOENT') throw error; return ''; }
  finally { await handle?.close(); }
}

export async function failureKind(dir,state) {
  let kind = 'UNCLASSIFIED';
  if (['NEEDS_SUPERVISOR','WORKER_INFRA_ERROR'].includes(state.error_kind)) kind = state.error_kind;
  if (state.error_kind === 'WORKER_INFRA_ERROR') {
    const line=(await prefix(path.join(dir,'error.txt'))).split('\n')[0];
    if (state.recovered_from==='runner-orphaned') kind='RUNNER_LOST';
    else if (line.startsWith('WORKER_INFRA_ERROR: Error: Ollama /api/chat falhou após ') && /connect ECONNREFUSED 127\.0\.0\.1:11434\b/.test(line)) kind='OLLAMA_OFFLINE';
    else if (line.startsWith('WORKER_INFRA_ERROR: Error: WORKER_INFRA_ERROR: worker terminou sem resposta final.')) kind='EMPTY';
  }
  if (state.error_kind === 'WORKER_INCOMPLETE') {
    const message = await prefix(path.join(dir, 'error.txt'));
    const marker = 'WORKER_INCOMPLETE: Error: WORKER_INCOMPLETE: ';
    if (state.failure_code === 'NO_PROGRESS' || message.startsWith(marker+'ausência de progresso verificável em quatro ações;')) kind = 'NO_PROGRESS';
    else if (message.startsWith(marker+'comando determinístico ')) kind='SEQUENCE';
    else if (message.startsWith(marker+'alteração obrigatória não comprovada;')) kind='NO_DIFF';
    else if (message.startsWith(marker+'CONTEXT_CAPACITY:')) kind = 'CONTEXT_CAPACITY';
    else if (message.startsWith(marker+'etapa obrigatória run_authorized_command falhou. TOOL_ERROR')) kind = 'VERIFIER_FAILED';
  }
  return kind;
}

// O Desktop mantém provedores já carregados durante a atualização. Eles
// indexam lessons[kind] diretamente. Conservar o vocabulário original em v1.
const baseKind = new Map([
  ['RUNNER_LOST','WORKER_INFRA_ERROR'],['OLLAMA_OFFLINE','WORKER_INFRA_ERROR'],
  ['EMPTY','WORKER_INFRA_ERROR'],['SEQUENCE','UNCLASSIFIED'],['NO_DIFF','UNCLASSIFIED'],
]);
function prepareMemory(db, migrateExisting=false) {
  db.exec(`PRAGMA busy_timeout=3000;
    BEGIN IMMEDIATE;
    CREATE TABLE IF NOT EXISTS failures_v1(ref TEXT PRIMARY KEY, kind TEXT NOT NULL, mode TEXT NOT NULL,
      completed TEXT, tools INTEGER, failed_tools INTEGER, compactions INTEGER);
    CREATE INDEX IF NOT EXISTS by_mode_v1 ON failures_v1(mode,kind);
    CREATE TABLE IF NOT EXISTS failure_details_v1(ref TEXT PRIMARY KEY, detail TEXT NOT NULL)`);
  if (!migrateExisting) return;
  // Inclui ocorrências já fora da retenção de jobs. Ambas as escritas são
  // publicadas juntas ou revertidas pelo fechamento da conexão.
  const migrate=db.prepare('INSERT OR IGNORE INTO failure_details_v1 SELECT ref,kind FROM failures_v1 WHERE kind=?');
  const normalize=db.prepare('UPDATE failures_v1 SET kind=? WHERE kind=?');
  for (const [detail,base] of baseKind) {
    migrate.run(detail);
    normalize.run(base,detail);
  }
}

export async function recordFailure(root, id, state) {
  if (state.status !== 'FAILED') return;
  if (!uuid.test(id) || state.job_id !== id) throw Error('Identidade de ocorrência divergente.');
  const dir = path.join(root, 'jobs', id);
  const request = JSON.parse(await fs.readFile(path.join(dir, 'request.json'), 'utf8'));
  const mode = ['read-only','write'].includes(request.mode) ? request.mode : 'unknown';
  const kind = await failureKind(dir,state);
  const date = Date.parse(state.completed_at);
  const db = new DatabaseSync(memoryFile(root));
  try {
    prepareMemory(db);
    db.prepare(`INSERT INTO failures_v1 VALUES(?,?,?,?,?,?,?) ON CONFLICT(ref) DO UPDATE SET
      kind=excluded.kind WHERE failures_v1.kind='UNCLASSIFIED' AND excluded.kind!='UNCLASSIFIED'`)
      .run(hash(id),baseKind.get(kind)??kind,mode,Number.isFinite(date) ? new Date(date).toISOString() : null,
        count(state.completed_tools),count(state.failed_tools),count(state.context_compactions));
    if (baseKind.has(kind)) db.prepare('INSERT OR IGNORE INTO failure_details_v1 VALUES(?,?)').run(hash(id),kind);
    db.exec('COMMIT');
  } finally { db.close(); }
}

async function readIndex(root, query, ...args) {
  try { await fs.access(memoryFile(root)); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const db = new DatabaseSync(memoryFile(root), {readOnly:true});
  try {
    db.exec('PRAGMA busy_timeout=3000');
    const details=db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='failure_details_v1'").get();
    const view=details ? '(SELECT ref,coalesce(detail,kind) AS kind,mode,completed,tools,failed_tools,compactions FROM failures_v1 LEFT JOIN failure_details_v1 USING(ref))' : 'failures_v1';
    return db.prepare(query.replace('FROM failures_v1','FROM '+view)).all(...args);
  } finally { db.close(); }
}

export async function memorySummary(root, mode) {
  if (!['read-only','write'].includes(mode)) throw Error('Selecione read-only ou write.');
  const rows = await readIndex(root,'SELECT kind,COUNT(*) AS occurrences FROM failures_v1 WHERE mode=? GROUP BY kind ORDER BY kind',mode);
  return rows.map(({kind,occurrences}) => ({kind,occurrences,action:(Object.hasOwn(lessons,kind)?lessons[kind]:lessons.UNCLASSIFIED)[1]}));
}

export async function exportMemory(root) {
  const occurrences = await readIndex(root,'SELECT ref,kind,mode,completed,tools,failed_tools,compactions FROM failures_v1 ORDER BY completed,ref');
  return {schema:'revezorai-operational-memory/v1',occurrences};
}

// Backfill is explicit on upgrade and safe to repeat after interrupted indexing.
export async function indexRetained(root) {
  const jobs = path.join(root,'jobs');
  const db = new DatabaseSync(memoryFile(root));
  try { prepareMemory(db,true); db.exec('COMMIT'); } finally { db.close(); }
  let failures = 0;
  for (const entry of await fs.readdir(jobs,{withFileTypes:true})) {
    if (!entry.isDirectory() || !uuid.test(entry.name)) continue;
    let state;
    try { state = JSON.parse(await fs.readFile(path.join(jobs,entry.name,'state.json'),'utf8')); }
    catch (error) { if (error.code === 'ENOENT') continue; throw error; }
    if (state.status === 'FAILED') { await recordFailure(root, entry.name, state); failures++; }
  }
  return failures;
}

const filename = fileURLToPath(import.meta.url);
if (process.argv[1] && path.resolve(process.argv[1]) === filename) {
  const root = path.dirname(filename);
  const option = process.argv[2];
  const output = option === '--index' ? {indexed:await indexRetained(root)}
    : option === '--catalog' ? lessons : option === '--export' ? await exportMemory(root) : await memorySummary(root,option);
  console.log(JSON.stringify(output,null,option === '--export' ? 2 : undefined));
}
