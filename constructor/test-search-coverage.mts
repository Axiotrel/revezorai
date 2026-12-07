import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { searchText } from '../localworker/worker-core.mjs';

test('a busca entrega a primeira ocorrência sem visitar a subárvore seguinte', async t => {
  const repo = await fs.mkdtemp(path.join(os.tmpdir(), 'search-coverage-'));
  t.after(async () => {
    assert.equal(path.dirname(repo), path.resolve(os.tmpdir()));
    await fs.rm(repo, { recursive: true, force: true });
  });
  await fs.writeFile(path.join(repo, 'AGENTS.md'), 'Regra local da fixture');
  await fs.writeFile(path.join(repo, 'a.txt'), 'Primeira linha\nALVO');
  await fs.mkdir(path.join(repo, 'z'));
  await fs.writeFile(path.join(repo, 'z', 'b.txt'), 'segundo ALVO');
  await fs.mkdir(path.join(repo, 'node_modules'));
  await fs.writeFile(path.join(repo, 'node_modules', 'ignorado'), 'ALVO');

  const readDir = fs.readdir.bind(fs);
  const visits: string[] = [];
  t.mock.method(fs, 'readdir', async (dir: string, options: { withFileTypes: true }) => {
    visits.push(dir);
    const entries = await readDir(dir, options);
    return entries.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  });
  const search = (query: string, count: number, target = '.') =>
    searchText(repo, target, query, false, false, count, new Set());
  await assert.rejects(searchText(repo, '.', undefined, false, false, 10, new Set()), /search_text exige o argumento "query"/);
  assert.deepEqual(visits, []);
  const first = await search('alvo', 1);
  assert.match(first, /a\.txt:2: ALVO/);
  assert.match(first, /Regra local da fixture/);
  assert.match(first, /limite de ocorrências \(1\)/);
  assert.deepEqual([...new Set(visits)], [repo]);
  const both = await search('alvo', 10);
  assert.match(both, /b\.txt:1: segundo ALVO/);
  assert.doesNotMatch(both, /ignorado|Pesquisa parcial/);
  assert.equal(await search('inexistente', 10), 'Nenhuma ocorrência encontrada.');
  const missing = await search('inexistente', 10, 'ausente');
  assert.match(missing, /Pesquisa parcial: 1 entrada\(s\) inacessível/);
  await fs.writeFile(path.join(repo, 'grande'), Buffer.alloc(2 * 1024 * 1024 + 1));
  assert.match(await search('inexistente', 10), /acima do limite de tamanho/);
});
