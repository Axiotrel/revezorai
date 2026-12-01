import assert from 'node:assert/strict';
import test from 'node:test';
import { createFailureTrace } from '../src/localworker/evidence-rendering.mjs';

test('o diagnóstico distribuído limita o histórico e preserva medidas observadas', () => {
  const trace = createFailureTrace();
  const state = { phase: 'starting', step: 0 };
  const report = () => JSON.parse(trace.render('WORKER_INCOMPLETE', state, 27).split('\n')[1]);
  assert.equal(report().last_capacity, null);
  assert.equal(report().actions_with_result, 0);
  trace.observe({ phase: 'context_compacted', checkpoint_id: 'c0001', context_before_tokens: 29000,
    context_after_tokens: 8000, context_limit_tokens: 32768 });
  trace.observe({ phase: 'ollama_request', active_messages: 5, active_tool_messages: 2 });
  trace.observe({ phase: 'strategy_blocked', step: 10, tool: 'context_recall', diagnostic: 'stagnation' });
  trace.observe({ phase: 'resource_wait', ram_available_bytes: 100, ram_reserve_bytes: 200 });
  for (let i = 1; i <= 10; i++) {
    trace.observe({ phase: 'tool_result', step: i, tool: i === 10 ? 'context_recall' : 'read_file', resource: 'a.md',
      ...(i === 10 ? { checkpoint_id: 'c0001', entry_index: 3, progress: false, stagnant_actions: 4 } : {}),
      outcome: i === 10 ? 'error' : 'ok', duration_ms: 1, args: { content: 'privado' } });
  }
  const result = report();
  assert.equal(result.elapsed_ms, 27);
  assert.equal(result.last_capacity.ram_available_bytes, 100);
  assert.equal(result.actions_with_result, 10);
  assert.equal(result.omitted_actions, 2);
  assert.deepEqual(result.recent_actions.map(action => action.step), [3,4,5,6,7,8,9,10]);
  assert.equal(result.recent_actions.at(-1).outcome, 'error');
  assert.equal(result.last_compaction.checkpoint_id, result.recent_actions.at(-1).checkpoint_id);
  assert.equal(result.recent_actions.at(-1).entry_index, 3);
  assert.equal(result.recent_actions.at(-1).stagnant_actions, 4);
  assert.equal(result.blocked_strategy.step, result.recent_actions.at(-1).step);
  assert.deepEqual(result.last_request_context, { active_messages: 5, active_tool_messages: 2 });
  assert.doesNotMatch(JSON.stringify(result), /privado/);
});
