/** Uso local observado em uma captura audit-jobs. CLI somente leitura, saída JSON. */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { assertAuditJobsA3F } from './audit-input-validation.mts';

type Meter = { samples: number; total: number | null };
type Job = {
  state: Record<string, unknown>;
  request?: { command_sequence?: string[] };
};

function meter(): Meter {
  return { samples: 0, total: null };
}

function accumulate(target: Meter, value: unknown) {
  if (value == null) return;
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0)
    throw new Error('INVALID_OBSERVED_VALUE');
  const total = (target.total ?? 0) + value;
  if (!Number.isSafeInteger(total)) throw new Error('OBSERVED_TOTAL_OVERFLOW');
  target.total = total;
  target.samples++;
}

function group() {
  return { jobs: 0, completed: 0, failed: 0, prompt_tokens: meter(),
    output_tokens: meter(), elapsed_ms: meter(), context_compactions: meter() };
}

export function summarizeCapture(bytes: Buffer) {
  const { jobs } = JSON.parse(bytes.toString('utf8'));
  assertAuditJobsA3F(jobs);
  const groups = { command_sequence: group(), other: group() };
  let nonterminal = 0, cancelled = 0;
  for (const job of jobs as Job[]) {
    const s = job.state;
    if (s.status === 'CANCELLED') { cancelled++; continue; }
    if (s.status !== 'COMPLETED' && s.status !== 'FAILED') { nonterminal++; continue; }
    const g = job.request?.command_sequence?.length ? groups.command_sequence : groups.other;
    g.jobs++;
    if (s.status === 'COMPLETED') g.completed++;
    else g.failed++;
    accumulate(g.prompt_tokens, s.prompt_tokens_observed);
    accumulate(g.output_tokens, s.output_tokens_observed);
    accumulate(g.context_compactions, s.context_compactions);
    if (s.started_at != null && s.completed_at != null) {
      if (typeof s.started_at !== 'string' || typeof s.completed_at !== 'string')
        throw new Error('INVALID_OBSERVED_TIMESTAMP');
      accumulate(g.elapsed_ms, Date.parse(s.completed_at) - Date.parse(s.started_at));
    }
  }
  return { schema: 1, capture_sha256: createHash('sha256').update(bytes).digest('hex'),
    records: jobs.length, nonterminal, cancelled, groups };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.length !== 3) {
    console.error('Uso: node constructor/audit-observed-usage.mts <inventory.json>');
    process.exitCode = 2;
  } else {
    try { console.log(JSON.stringify(summarizeCapture(readFileSync(process.argv[2])), null, 2)); }
    catch (error) { console.error(error instanceof Error ? error.message : String(error)); process.exitCode = 1; }
  }
}
