import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeCapture } from './audit-observed-usage.mts';

function job(n: number, status: string, readings = {}, sequence: string[] = []) {
  return { id: '00000000-0000-4000-8000-' + String(n).padStart(12, '0'),
    state: { status, ...readings }, request: { command_sequence: sequence }, events: [] };
}

function summarize(...jobs: ReturnType<typeof job>[]) {
  return summarizeCapture(Buffer.from(JSON.stringify({ jobs })));
}

test('distingue zero medido, ausência, falha e instantâneo não terminal', () => {
  const r = summarize(job(1, 'COMPLETED', { prompt_tokens_observed: 0 }, ['extract']),
    job(2, 'FAILED', { output_tokens_observed: 17, started_at: '2026-10-01T00:00:00Z',
      completed_at: '2026-10-01T00:00:01Z' }), job(3, 'RUNNING'), job(4, 'CANCELLED'));
  assert.deepEqual(r.groups.command_sequence.prompt_tokens, { samples: 1, total: 0 });
  assert.deepEqual(r.groups.other.prompt_tokens, { samples: 0, total: null });
  assert.deepEqual(r.groups.other.output_tokens, { samples: 1, total: 17 });
  assert.deepEqual(r.groups.other.elapsed_ms, { samples: 1, total: 1000 });
  assert.equal(r.groups.other.failed, 1);
  assert.equal(r.nonterminal, 1);
  assert.equal(r.cancelled, 1);
});

test('rejeita duplicidade, medição inválida e duração negativa', () => {
  const j = job(1, 'FAILED');
  assert.throws(() => summarize(j, j), /MALFORMED_AUDIT_INPUT/);
  assert.throws(() => summarize(job(2, 'FAILED', { prompt_tokens_observed: '0' })), /INVALID_OBSERVED_VALUE/);
  assert.throws(() => summarize(job(2, 'FAILED', { started_at: '2026-11-02', completed_at: '2026-11-01' })), /INVALID_OBSERVED_VALUE/);
});
