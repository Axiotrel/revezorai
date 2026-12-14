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
const rows = [], seen = new Set();
for (const root of roots) {
  const jobs = path.join(root,'jobs');
  for (const e of await fs.readdir(jobs,{withFileTypes:true})) {
    if (!e.isDirectory() || !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(e.name)) continue;
    const dir = path.join(jobs,e.name), s = await read(path.join(dir,'state.json'));
    if (!s || ![s.created_at,s.started_at,s.completed_at,s.last_event_at].some(onDay) || seen.has(e.name)) continue;
    if (s.job_id !== e.name) throw Error('Identidade de estado divergente.');
    seen.add(e.name);
    const q = await read(path.join(dir,'request.json')), d = await read(path.join(dir,'delivery.json'));
    const runtime = await read(path.join(dir,'runtime.json'));
    const started = Date.parse(s.started_at), ended = Date.parse(s.completed_at);
    rows.push({ref:createHash('sha256').update(e.name).digest('hex').slice(0,16),
      created:new Date(s.created_at).toISOString(),status:known(s.status,['FAILED','COMPLETED','RUNNING','QUEUED','CANCELLED']),
      failure:s.status==='FAILED' ? await failureKind(dir,s) : null,
      suspension_requested:Boolean(q?.handoff),handoff_persisted:Boolean(await read(path.join(dir,'handoff.json'))),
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
const mcp = {}, rejected = [];
try {
  const midnight = Date.parse(day+'T00:00:00Z');
  const query = db.prepare("SELECT created_at_ms,item_json FROM thread_items WHERE item_type='mcpToolCall' AND created_at_ms>=? AND created_at_ms<?");
  for (const r of query.iterate(midnight-86400000,midnight+2*86400000)) {
    if (calendar.format(new Date(r.created_at_ms)) !== day) continue;
    const i = JSON.parse(r.item_json);
    if (i.server !== 'localworker' || !/^local_(analyze|result|review|monitor|status|cancel|delete)$/.test(i.tool)) continue;
    const status = i.error || i.result?.isError ? 'error' : known(i.status,['failed','completed','inProgress']) ?? 'unknown';
    const key = i.tool+'/'+status;
    mcp[key] = (mcp[key]??0)+1;
    if (i.tool === 'local_analyze' && ['failed','error'].includes(status)) {
      const msg = i.result?.content?.[0]?.text ?? '';
      const cause = msg.startsWith('Input validation error: Invalid arguments for tool local_analyze: queue.id:') ? 'INVALID_QUEUE_ID'
        : msg.startsWith('WORKER_REQUEST_REJECTED: finish_after_validation exige') ? 'INVALID_VALIDATED_EDIT'
        : msg.startsWith('WORKER_REQUEST_REJECTED: A chave de atribuição já identifica outro pedido.') ? 'QUEUE_KEY_CONFLICT'
        : msg.startsWith('WORKER_REQUEST_REJECTED: Verificador inline:') ? 'INLINE_ACCEPTANCE_MISSING' : 'UNKNOWN';
      rejected.push({at:new Date(r.created_at_ms).toISOString(),cause});
    }
  }
} finally { db.close(); }
console.log(JSON.stringify({day,timezone:'America/Sao_Paulo',captured_at:new Date().toISOString(),mcp,rejected,jobs:rows.sort((a,b)=>a.created.localeCompare(b.created))},null,2));
