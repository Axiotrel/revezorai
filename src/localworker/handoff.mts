// Contrato do aviso final. O contexto pertence ao Supervisor e não integra o prompt do Worker.
import { constants, promises as fs } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as z from 'zod/v4';
import { ROOT, getState, jobDir, readJson } from './job-store.mjs';
import { monitorIndexUrl, monitorUrl } from './monitor.mjs';
import { reviewSnapshotQ8S } from './supervisor-review.mjs';

const summary = z.string().trim().min(1).max(480).regex(/^[^\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+$/u);
const pending = z.array(summary).max(32);
export const handoffSchema = z.object({
  previous: z.object({ action: summary, result: summary, status: summary, remaining: pending }).strict().nullable(),
  goal: summary, objective: summary, action: summary,
  unit_pending: pending.min(1), global_pending: pending,
}).strict();

const quote = (s: string) => s.replace(/[\\`*_[\]<>~|]/g, '\\$&');
const items = (list: string[]) => list.length ? list.map(quote).join(' · ') : 'Nenhuma adicional.';

export function handoffNotice(context, jobId, monitor, status = 'RUNNING', admitted = 'RUNNING') {
  const url = monitorUrl(monitor, jobId);
  if (!context) return { status: 'CONTEXT_REQUIRED', instruction: 'Antes da suspensão, informe handoff e thread_id em local_status para este job. Não repita o despacho.' };
  const h = handoffSchema.parse(context);
  const previous = h.previous ? [
    'Ação retomada — ' + quote(h.previous.action),
    'Resultado verificado — ' + quote(h.previous.result),
    'Estado — ' + quote(h.previous.status),
    'Pendências anteriores — ' + items(h.previous.remaining),
  ].map(line => '- ' + line).join('\n') : 'Primeiro repasse, sem retomada anterior.';
  const final_message = [
    '**Retomada anterior**', '', previous, '', '**Novo repasse**', '',
    '- Objetivo global — ' + quote(h.goal), '- Objetivo imediato — ' + quote(h.objective),
    '- Ação delegada — ' + quote(h.action),
    '- Job `' + jobId + '` · ' + (admitted==='QUEUED'?'QUEUED na atribuição.':'RUNNING no despacho.') +
      (admitted==='QUEUED' && status==='RUNNING'?' Execução iniciada.':'') +
      (['COMPLETED','FAILED'].includes(status) ? ' Estado observado: ' + status + ', revisão pendente.' : ''),
    '- Pendências da unidade — ' + items(h.unit_pending),
    '- Até a conclusão definitiva — ' + items(h.global_pending), '',
    '[Monitorar este job](' + url + ') · [Painel de jobs](' + monitorIndexUrl(monitor) + ')',
  ].join('\n');
  return { status: 'PREPARED', final_message };
}

export async function optionalJson(file) {
  try { return await readJson(file); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
}

// Stop não abre o monitor, consulta o modelo, reenvia jobs ou altera a conversa.
export async function checkStop(event) {
  if (event.hook_event_name !== 'Stop' || event.agent_id || event.agent_type) return {};
  const thread = event.session_id;
  if (!z.string().uuid().safeParse(thread).success) return {};
  const sameRoot = async (a, b) => path.relative(await fs.realpath(a), await fs.realpath(b)) === '';
  const pointer = await optionalJson(path.join(ROOT, 'handoffs', thread + '.json'));
  if (!pointer || (pointer.turn_id && pointer.turn_id !== event.turn_id)) return {};
  const dir = jobDir(pointer.job_id);
  const request = await optionalJson(path.join(dir, 'request.json'));
  if (!request) return {}; // Job removido ou criação interrompida antes da persistência.
  if (request.thread_id !== thread || !await sameRoot(request.repoPath, event.cwd) ||
      (request.continuity?.originTurnId ?? null) !== pointer.turn_id) throw Error('Vínculo do pedido divergente.');
  const state = await getState(pointer.job_id);
  if (state.job_id !== pointer.job_id) throw Error('Estado de outro job.');
  if (state.status === 'CANCELLED') return {};
  if (['FAILED','COMPLETED'].includes(state.status) && (await reviewSnapshotQ8S(state.job_id)).assessment) return {};
  const dispatch = await optionalJson(path.join(dir,'dispatch.json'));
  if (dispatch?.job_id !== state.job_id || dispatch?.status !== (request.queue?'QUEUED':'RUNNING')) throw Error('Despacho sem recibo confirmado.');
  if (request.queue && !await (await import('./serial-queue.mjs')).confirmedWaiting(state.job_id)) throw Error('Aceite durável da fila não confirmado.');
  if (!pointer.turn_id || !event.turn_id) throw Error('Turno do despacho não confirmado.');
  const context = request.handoff ?? await optionalJson(path.join(dir, 'handoff.json'));
  const fix = reason => event.stop_hook_active
    ? { continue:false, systemMessage:'Repasse não aceito. ' + reason }
    : { decision:'block', reason };
  if (!context) return fix('Complete o contexto do mesmo job ' + state.job_id + ' por local_status com thread_id e handoff. Use o aviso na mensagem final, sem redelegar.');
  const monitor = await readJson(path.join(ROOT, 'monitor.json'));
  if (!Number.isInteger(monitor.port) || monitor.port < 1 || monitor.port > 65535 || !/^[a-f0-9]{64}$/i.test(monitor.token)) throw Error('Descritor do monitor inválido.');
  const notice = handoffNotice(context, state.job_id, monitor, state.status,dispatch.status);
  const response = await fetch(monitorUrl(monitor, state.job_id), {redirect:'error',signal:AbortSignal.timeout(1800)});
  await response.body?.cancel();
  if (response.status !== 200 || !response.headers.get('content-type')?.startsWith('text/html')) throw Error('Painel do job indisponível.');
  const message = (event.last_assistant_message ?? '').replaceAll('\r\n','\n').trim();
  if (message === notice.final_message || message.startsWith(notice.final_message + '\n\n')) return {};
  return fix('A mensagem final do job ' + state.job_id + ' omitiu ou alterou o aviso. Use handoff.final_message do recibo; se o endereço ou estado mudou, recupere o aviso com local_status. Preserve o job existente.');
}

async function register(file, node) {
  if (!path.isAbsolute(file) || path.basename(file) !== 'hooks.json' || !path.isAbsolute(node) ||
      path.relative(await fs.realpath(node), await fs.realpath(process.execPath)) !== '') throw Error('Destino ou executável inválido.');
  const loader = fileURLToPath(import.meta.url).replaceAll('\\', '/');
  if (!/^[\p{L}\p{N}_~. /:\\-]+$/u.test(loader) || !/^[A-Za-z0-9_~./:\\-]+$/.test(node)) throw Error('Caminho incompatível com o shell do hook.');
  const command = node.replaceAll('\\', '/') + ' "' + loader + '"';
  const lock = await fs.open(file + '.handoff.lock','wx');
  try {
    const before = await fs.readFile(file).catch(e => { if (e.code === 'ENOENT') return null; throw e; });
    const doc = before ? JSON.parse(before.toString('utf8').replace(/^\uFEFF/,'')) : {hooks:{}};
    if (!doc.hooks || typeof doc.hooks !== 'object' || Array.isArray(doc.hooks)) throw Error('hooks.json incompatível.');
    const stops = doc.hooks.Stop ?? [];
    if (!Array.isArray(stops)) throw Error('Definição Stop incompatível.');
    const owned = stops.flatMap(group => group.hooks).filter(h => /[/\\]handoff\.mjs"/i.test(h?.command ?? ''));
    const handler = {type:'command', command, timeout:10, statusMessage:'Verificando o repasse ao LocalWorker'};
    if (owned.length) {
      if (owned.length !== 1 || owned[0].command !== command || owned[0].type !== 'command' || owned[0].async || owned[0].commandWindows) throw Error('Hook de repasse divergente. Definição preservada.');
      return;
    }
    doc.hooks.Stop = [...stops,{hooks:[handler]}];
    if (before) {
      const st = await fs.lstat(file);
      if (!st.isFile() || st.isSymbolicLink() || st.nlink !== 1) throw Error('hooks.json redirecionado.');
      await fs.copyFile(file,file + '.backup-' + Date.now(),constants.COPYFILE_EXCL);
      if (!(await fs.readFile(file)).equals(before)) throw Error('Configuração alterada durante a instalação.');
    }
    await fs.writeFile(file + '.handoff.tmp', JSON.stringify(doc,null,2)+'\n',{flag:'wx'});
    try { await fs.rename(file + '.handoff.tmp',file); }
    finally { await fs.rm(file + '.handoff.tmp',{force:true}); }
  } finally { await lock.close(); await fs.unlink(file + '.handoff.lock'); }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url) && process.argv[2] === '--register') {
  try { await register(process.argv[3],process.argv[4]); console.log('Hook Stop registrado. Confira a confiança no Desktop.'); }
  catch (error) { console.error(error.message); process.exitCode=1; }
} else if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const parts = []; for await (const part of process.stdin) parts.push(part);
    const event = JSON.parse(Buffer.concat(parts).toString('utf8'));
    console.log(JSON.stringify(await checkStop(event)));
  } catch {
    console.log(JSON.stringify({continue:false, systemMessage:'Repasse não aceito. Não foi possível verificar o vínculo do turno, o estado ou o painel local. Preserve o job e confira local_status.'}));
  }
}
