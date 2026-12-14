// Local, read-only. Output is limited to enumerated statuses and numeric measurements.
import { promises as fs } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { failureKind } from '../localworker/operational-memory.mjs';

const [day, client, ...roots] = process.argv.slice(2);
if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !client || !roots.length) throw Error('Uso: <AAAA-MM-DD> <CodexHome> <WorkerHome> [...]');
const calendar = new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'});
const onDay = date => Boolean(date) && Number.isFinite(Date.parse(date)) && calendar.format(new Date(date)) === day;
const read = async file => {
  try { return JSON.parse(await fs.readFile(file,'utf8')); }
  catch (error) { if (error.code === 'ENOENT') return null; throw error; }
};
const known = (v,list) => list.includes(v) ? v : null;
const numeric = v => Number.isSafeInteger(v) && v>=0 ? v : null;
// Counterfactual lower bound. Forget all previously seen evidence on a
// checkpoint, even when it actually remained active. Do not replay any call.
async function duplicateReadBytes(dir) {
  let evidence, log;
  try {
    [evidence,log] = await Promise.all(['evidence.jsonl','worker.log'].map(f=>fs.readFile(path.join(dir,f),'utf8')));
  } catch (error) { if (error.code==='ENOENT') return null; throw error; }
  const queue = new Map(), active = new Set(), archived = new Set();
  const keyOf = (tool,value) => tool+createHash('sha256').update(value).digest('hex');
  for (const line of evidence.split('\n').filter(Boolean)) {
    const r = JSON.parse(line);
    const key = JSON.stringify([r.step,r.tool,r.outcome]);
    if (!queue.has(key)) queue.set(key,[]);
    queue.get(key).push(r);
  }
  let repeated = 0, bytes = 0, archivedRepeats = 0, archivedBytes = 0;
  for (const line of log.split('\n')) {
    const begin = line.indexOf(' {');
    if (begin<0) continue;
    let e;
    try { e = JSON.parse(line.slice(begin+1)); } catch { active.clear(); continue; }
    if (e.phase==='context_compacted' || e.phase==='log_compacted') {
      active.clear();
      if (/^c\d{4}$/.test(e.checkpoint_id)) {
        const snapshot = await read(path.join(dir,'context',e.checkpoint_id+'.json'));
        for (const entry of snapshot?.entries??[]) {
          if (entry.role==='tool' && ['read_file','search_text'].includes(entry.tool_name) && typeof entry.content === 'string')
            archived.add(keyOf(entry.tool_name,entry.content));
        }
      }
    }
    if (e.phase!=='tool_result' || !['read_file','search_text'].includes(e.tool) || e.outcome!=='ok') continue;
    const result = queue.get(JSON.stringify([e.step,e.tool,e.outcome]))?.shift()?.result;
    if (typeof result!=='string' || result.length>24000) continue;
    const key = keyOf(e.tool,result);
    if (active.has(key) && e.progress===false) { repeated++; bytes+=Buffer.byteLength(result); }
    else if (archived.has(key) && e.progress===false) { archivedRepeats++; archivedBytes+=Buffer.byteLength(result); }
    active.add(key);
  }
  return {repeated,bytes,archived_repeats:archivedRepeats,archived_bytes:archivedBytes};
}
const rows = [], seen = new Set(), completionTimes = new Map(), origins = new Map();
for (const root of roots) {
  const jobs = path.join(root,'jobs');
  for (const e of await fs.readdir(jobs,{withFileTypes:true})) {
    if (!e.isDirectory() || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(e.name)) continue;
    const dir = path.join(jobs,e.name), s = await read(path.join(dir,'state.json'));
    if (!s || ![s.created_at,s.started_at,s.completed_at,s.last_event_at].some(onDay) || seen.has(e.name)) continue;
    if (s.job_id !== e.name) throw Error('Identidade de estado divergente.');
    seen.add(e.name);
    const q = await read(path.join(dir,'request.json')), d = await read(path.join(dir,'delivery.json'));
    if (q?.thread_id && q.continuity?.originTurnId) origins.set(e.name,JSON.stringify([q.thread_id,q.continuity.originTurnId]));
    const runtime = await read(path.join(dir,'runtime.json'));
    const started = Date.parse(s.started_at), ended = Date.parse(s.completed_at);
    if (Number.isFinite(ended)) completionTimes.set(e.name,ended);
    rows.push({ref:createHash('sha256').update(e.name).digest('hex').slice(0,16),
      completed_at:Number.isFinite(ended) ? new Date(ended).toISOString() : null,
      failure_on_day:s.status==='FAILED' && onDay(s.completed_at),
      created:new Date(s.created_at).toISOString(),status:known(s.status,['FAILED','COMPLETED','RUNNING','QUEUED','CANCELLED']),
      failure:s.status==='FAILED' ? await failureKind(dir,s) : null,
      duplicate_read_payload:s.status==='FAILED' ? await duplicateReadBytes(dir) : null,
      suspension_requested:Boolean(q?.handoff),handoff_sidecar:Boolean(await read(path.join(dir,'handoff.json'))),
      mode:known(q?.mode,['read-only','write']),execution:known(runtime?.execution,['command_sequence','model_requested']),
      elapsed_s:Number.isFinite(ended-started) ? Math.round((ended-started)/1000) : null,
      request_chars:q?.task?.length,reads:q?.required_read_paths?.length,targets:q?.required_change_paths?.length,
      verifiers:q?.required_command_ids?.length,tools:numeric(s.completed_tools),failed_tools:numeric(s.failed_tools),
      requested_window:numeric(runtime?.options_sent?.num_ctx),context:numeric(s.context_limit_tokens),compactions:numeric(s.context_compactions),
      prompt_tokens_total:numeric(s.prompt_tokens_observed),output_tokens_total:numeric(s.output_tokens_observed),
      delivery:known(d?.status,['QUEUED_TO_CHAT','PAUSED_USER','PENDING','AMBIGUOUS','FAILED','TEST_SUPPRESSED'])});
  }
}
// Include native MCP transport failures that never produced a job. Text from
// other tools and historical messages is not used as evidence of an invocation.
const db = new DatabaseSync(path.join(client,'thread_history_1.sqlite'),{readOnly:true});
const mcp = {}, rejected = [], notices = new Map(), handoffs = {}, handoffDifferences = [];
try {
  const midnight = Date.parse(day+'T00:00:00Z');
  const query = db.prepare("SELECT thread_id,turn_id,created_at_ms,item_json FROM thread_items WHERE item_type='mcpToolCall' AND created_at_ms>=? AND created_at_ms<? ORDER BY created_at_ms,rollout_ordinal");
  for (const r of query.iterate(midnight-86400000,midnight+2*86400000)) {
    if (calendar.format(new Date(r.created_at_ms)) !== day) continue;
    const i = JSON.parse(r.item_json);
    if (i.server !== 'localworker' || !/^local_(analyze|result|review|monitor|status|cancel|delete)$/.test(i.tool)) continue;
    const status = i.error || i.result?.isError ? 'error' : known(i.status,['failed','completed','inProgress']) ?? 'unknown';
    const key = i.tool+'/'+status;
    mcp[key] = (mcp[key]??0)+1;
    if (['local_analyze','local_status','local_result'].includes(i.tool) && status==='completed') {
      let result;
      try { result=JSON.parse(i.result?.content?.[0]?.text); } catch {}
      const pair = JSON.stringify([r.thread_id,r.turn_id]);
      if (notices.has(pair) && ['FAILED','COMPLETED','CANCELLED'].includes(result?.status) &&
          (result.job_id??i.arguments?.job_id)===notices.get(pair).id) notices.delete(pair);
      if (typeof result?.handoff?.final_message==='string' && result.handoff.final_message.length &&
          ['RUNNING','QUEUED'].includes(result.status))
        notices.set(pair,{id:result.job_id,text:result.handoff.final_message});
    }
    if (i.tool === 'local_analyze' && ['failed','error'].includes(status)) {
      const msg = i.result?.content?.[0]?.text ?? '';
      const cause = msg.startsWith('Input validation error: Invalid arguments for tool local_analyze: queue.id:') ? 'INVALID_QUEUE_ID'
        : msg.startsWith('WORKER_REQUEST_REJECTED: finish_after_validation exige') ? 'INVALID_VALIDATED_EDIT'
        : msg.startsWith('WORKER_REQUEST_REJECTED: A chave de atribuição já identifica outro pedido.') ? 'QUEUE_KEY_CONFLICT'
        : msg.startsWith('WORKER_REQUEST_REJECTED: Verificador inline:') ? 'INLINE_ACCEPTANCE_MISSING' : 'UNKNOWN';
      rejected.push({at:new Date(r.created_at_ms).toISOString(),cause});
    }
  }
  const finalItem = db.prepare('SELECT i.item_json,i.created_at_ms,t.completed_at FROM thread_turns t JOIN thread_items i ON i.thread_id=t.thread_id AND i.item_id=t.final_agent_item_id WHERE t.thread_id=? AND t.turn_id=?');
  for (const [pair,notice] of notices) {
    if (origins.get(notice.id)!==pair) {
      const key=origins.has(notice.id)?'other_turn':'unverified_origin';
      handoffs[key]=(handoffs[key]??0)+1;
      continue;
    }
    const final = finalItem.get(...JSON.parse(pair));
    const text = final && JSON.parse(final.item_json)?.text;
    const ended=completionTimes.get(notice.id);
    const state = typeof text !== 'string' ? 'final_unavailable' : text.startsWith(notice.text) ? 'exact_prefix'
      : Number.isFinite(ended) && ended<=Math.max(final.created_at_ms,1000*(final.completed_at??0)) ? 'terminal_before_final' : 'different_prefix';
    if (state==='different_prefix') handoffDifferences.push({
      ref:createHash('sha256').update(notice.id).digest('hex').slice(0,16),
      block_present:text.includes(notice.text), job_mentioned:text.includes(notice.id),
      previous_heading:text.includes('Retomada anterior'),new_heading:text.includes('Novo repasse'),
      monitor_urls_present:[...notice.text.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].filter(m=>text.includes(m[1])).length,
    });
    handoffs[state]=(handoffs[state]??0)+1;
  }
} finally { db.close(); }
console.log(JSON.stringify({day,timezone:'America/Sao_Paulo',captured_at:new Date().toISOString(),mcp,rejected,handoffs,handoff_differences:handoffDifferences,jobs:rows.sort((a,b)=>a.created.localeCompare(b.created))},null,2));
