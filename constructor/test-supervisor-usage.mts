import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { compare, interval, snapshot } from './supervisor-usage.mts';

test('mede diferenças por identidade e recusa pares incompatíveis', t => {
  const repo = mkdtempSync(path.join(os.tmpdir(), 'usage-probe-'));
  t.after(() => {
    assert.equal(path.dirname(repo), path.resolve(os.tmpdir()));
    rmSync(repo, { recursive: true, force: true });
  });
  const dbFile = path.join(repo, 'counters.sqlite'), spec = path.join(repo, 'pedido.md');
  const thread = '00000000-0000-4000-8000-000000000001';
  writeFileSync(spec, 'Mesma entrada e mesmo teste de aceite.');
  const db = new DatabaseSync(dbFile);
  try {
    db.exec('CREATE TABLE threads(id TEXT PRIMARY KEY,cwd TEXT,created_at INTEGER,model TEXT,model_provider TEXT,tokens_used INTEGER)');
    db.prepare('INSERT INTO threads VALUES(?,?,?,?,?,?)').run(thread, repo, 42, 'model', 'provider', 90);
  } finally { db.close(); }
  const base = snapshot(dbFile, thread, repo, spec, 'direct');
  assert.equal(base.tokens, 90);
  assert.throws(() => snapshot(dbFile, thread, path.dirname(repo), spec, 'direct'), /THREAD_REPO_MISMATCH/);
  const at = (sec: number, tokens: number, mode = 'direct') => ({ ...base, mode, tokens,
    observed_at: new Date(1000 * sec).toISOString() });
  const a = at(1, 90), b = at(3, 110), c = at(4, 115, 'assisted'), d = at(6, 160, 'assisted');
  const pair = compare(a,b,c,d);
  assert.equal(pair.direct.tokens_observed, 20);
  assert.equal(pair.assisted.tokens_observed, 45);
  assert.equal(pair.assisted_minus_direct_tokens, 25);
  assert.equal(pair.paid_amount, null);
  assert.equal(interval(a, at(2, 90)).tokens_observed, 0);
  assert.throws(() => interval(b,a), /REVERSED_OR_RESET/);
  assert.throws(() => interval(a,at(3, 75)), /REVERSED_OR_RESET/);
  assert.throws(() => interval(a,{ ...b, provider: 'other' }), /IDENTITY_CHANGED/);
  assert.throws(() => compare(a,b,at(2,100,'assisted'),d), /OVERLAPPING_THREAD/);
  assert.throws(() => compare(a,b,{ ...c, demand_sha256: '1'.repeat(64) },
    { ...d, demand_sha256: '1'.repeat(64) }), /NOT_COMPARABLE/);
});
