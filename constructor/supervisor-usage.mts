/** Medição pontual e somente leitura. Não acompanha chats em segundo plano. */
import { createHash } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { pathToFileURL } from 'node:url';

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const digest = /^[a-f0-9]{64}$/;
type Sample = ReturnType<typeof snapshot>;

function repoKey(repo: string) {
  const absolute = path.resolve(repo.replace(/^\\\\\?\\/u, ''));
  return process.platform === 'win32' ? absolute.toLowerCase() : absolute;
}

export function snapshot(database: string, thread: string, repo: string, demandFile: string, mode: string) {
  if (!uuid.test(thread) || !['direct', 'assisted'].includes(mode)) throw new Error('THREAD_OR_MODE_INVALID');
  const spec = statSync(demandFile);
  if (!spec.isFile() || spec.size > 1024 * 1024) throw new Error('DEMAND_EXPECTED_SMALL_FILE');
  const demand = readFileSync(demandFile);
  if (!demand.length) throw new Error('EMPTY_DEMAND');
  const db = new DatabaseSync(database, { readOnly: true });
  try {
    const row = db.prepare('SELECT cwd, created_at, model, model_provider, tokens_used FROM threads WHERE id = ?').get(thread);
    if (!row || typeof row.cwd !== 'string' || repoKey(row.cwd) !== repoKey(repo))
      throw new Error('THREAD_REPO_MISMATCH');
    if (typeof row.tokens_used !== 'number' || !Number.isSafeInteger(row.tokens_used) || row.tokens_used < 0)
      throw new Error('TOKEN_COUNTER_UNAVAILABLE');
    return { schema: 1, source: 'threads.tokens_used', database: path.resolve(database),
      thread, thread_created_at: row.created_at, repo: repoKey(repo), model: row.model,
      provider: row.model_provider, demand_sha256: createHash('sha256').update(demand).digest('hex'),
      mode, observed_at: new Date().toISOString(), tokens: row.tokens_used };
  } finally { db.close(); }
}

function check(s: Sample) {
  if (!s || s.schema !== 1 || s.source !== 'threads.tokens_used' || !uuid.test(s.thread) ||
    !digest.test(s.demand_sha256) || !['assisted', 'direct'].includes(s.mode) ||
    !Number.isSafeInteger(s.tokens) || s.tokens < 0 || !Number.isFinite(Date.parse(s.observed_at)) ||
    typeof s.observed_at !== 'string' || typeof s.database !== 'string' || !s.database || typeof s.repo !== 'string' || !s.repo ||
    !Number.isSafeInteger(s.thread_created_at)) throw new Error('INVALID_SAMPLE');
}

export function interval(start: Sample, end: Sample) {
  check(start);
  check(end);
  const keys = ['database', 'thread', 'thread_created_at', 'repo', 'mode', 'model', 'provider', 'demand_sha256'] as const;
  if (keys.some(key => start[key] !== end[key])) throw new Error('INTERVAL_IDENTITY_CHANGED');
  const duration_ms = Date.parse(end.observed_at) - Date.parse(start.observed_at);
  if (duration_ms <= 0 || end.tokens < start.tokens) throw new Error('REVERSED_OR_RESET_COUNTER');
  return { mode: start.mode, tokens_observed: end.tokens - start.tokens, duration_ms };
}

export function compare(a: Sample, b: Sample, c: Sample, d: Sample) {
  const direct = interval(a, b), assisted = interval(c, d);
  if (a.mode !== 'direct' || c.mode !== 'assisted' || a.repo !== c.repo ||
      a.demand_sha256 !== c.demand_sha256 || !a.model || !a.provider ||
      a.model !== c.model || a.provider !== c.provider) throw new Error('RUNS_NOT_COMPARABLE');
  if (a.thread === c.thread && Math.max(Date.parse(a.observed_at), Date.parse(c.observed_at)) <
      Math.min(Date.parse(b.observed_at), Date.parse(d.observed_at))) throw new Error('OVERLAPPING_THREAD');
  return { direct, assisted, assisted_minus_direct_tokens: assisted.tokens_observed - direct.tokens_observed,
    paid_amount: null, acceptance: 'revisão independente necessária' };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [action, ...args] = process.argv.slice(2);
  const load = (name: string): Sample => JSON.parse(readFileSync(name, 'utf8').replace(/^\uFEFF/, ''));
  try {
    let result;
    if (action === 'snapshot' && args.length === 5) result = snapshot(args[0], args[1], args[2], args[3], args[4]);
    else if (action === 'delta' && args.length === 2) result = interval(load(args[0]), load(args[1]));
    else if (action === 'compare' && args.length === 4) result = compare(load(args[0]), load(args[1]), load(args[2]), load(args[3]));
    else throw new Error('Uso: snapshot <db> <thread> <repo> <demanda> <direct|assisted> | delta <início> <fim> | compare <direto-início> <direto-fim> <assistido-início> <assistido-fim>');
    console.log(JSON.stringify(result));
  } catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; }
}
