import assert from 'node:assert/strict';
import test from 'node:test';
import { createFailureTrace } from '../src/localworker/evidence-rendering.mjs';

test('o diagnóstico distribuído limita o histórico e preserva medidas observadas', () => {
  const trace = createFailureTrace();
  const state = { phase: 'starting', step: 0 };
  const report = () => JSON.parse(trace.render('WORKER_INCOMPLETE', state, 27).split('\n')[1]);
  assert.equal(report().last_capacity, null);
  assert.equal(report().actions_with_result, 0);
  trace.observe({ phase: 'resource_wait', ram_available_bytes: 100, ram_reserve_bytes: 200 });
  for (let i = 1; i <= 10; i++) {
    trace.observe({ phase: 'tool_result', step: i, tool: 'read_file', resource: 'a.md',
      outcome: i === 10 ? 'error' : 'ok', duration_ms: 1, args: { content: 'privado' } });
  }
  const result = report();
  assert.equal(result.elapsed_ms, 27);
  assert.equal(result.last_capacity.ram_available_bytes, 100);
  assert.equal(result.actions_with_result, 10);
  assert.equal(result.omitted_actions, 2);
  assert.deepEqual(result.recent_actions.map(action => action.step), [3,4,5,6,7,8,9,10]);
  assert.equal(result.recent_actions.at(-1).outcome, 'error');
  assert.doesNotMatch(JSON.stringify(result), /privado/);
});
