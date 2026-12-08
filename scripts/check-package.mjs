import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const json = path => JSON.parse(readFileSync(new URL('../' + path, import.meta.url), 'utf8'));
const pkg = json('package.json');
const worker = json('src/localworker/package.json');
const lock = json('src/localworker/governance.lock.json');
const integrationId = 1398950881;
const args = process.argv.slice(2);
const slugPattern = /^[\w.-]+\/[\w.-]+$/;

function slugOf(url) {
  const match = /^(?:https:\/\/github\.com\/|ssh:\/\/git@github\.com\/|git@github\.com:)([\w.-]+\/[\w.-]+?)(?:\.git)?$/i.exec(url);
  assert.ok(match && match[0] === url, 'Destino GitHub inválido ou múltiplo');
  return match[1];
}

function github(endpoint) {
  return JSON.parse(execFileSync('gh', ['api', endpoint], { encoding: 'utf8', timeout: 20000 }));
}

assert.equal(pkg.name, worker.productId);
assert.ok(pkg.description.includes(worker.displayName));
assert.ok(pkg.license?.trim(), 'Licença ausente');
assert.equal(pkg.repository.type, 'git');
const product = slugOf(pkg.repository.url.replace(/^git\+/, ''));
const web = 'https://github.com/' + product;
assert.equal(pkg.homepage, web + '#readme');
assert.equal(pkg.bugs.url, web + '/issues');
assert.deepEqual(pkg.files.toSorted(), ['README.md', 'howto.md', 'src/']);
assert.ok(slugPattern.test(pkg.agentsUpstream.upstreamRepository));
assert.notEqual(pkg.agentsUpstream.upstreamRepository.toLowerCase(), product.toLowerCase());

if (args.length === 2 && args[0] === '--tag') {
  assert.equal(args[1].replace(/^v/, ''), pkg.version, 'Tag divergente da versão do produto');
} else if (args.length === 3 && args[0] === '--destinations') {
  const slugs = new Set(args.slice(1).map(slugOf));
  const current = github('repositories/' + integrationId);
  assert.equal(product, current.full_name, 'Atualize o package.json após transferência ou renomeação');
  for (const slug of slugs) {
    if (slug !== current.full_name) assert.equal(github('repos/' + slug).id, integrationId, 'Remoto alheio à integração');
  }
} else if (args.length === 1 && args[0] === '--upstream') {
  const current = github('repositories/' + integrationId);
  assert.equal(current.full_name, product);
  const license = current.license?.spdx_id;
  if (license && license !== 'NOASSERTION') assert.equal(pkg.license, license);
  assert.equal(github('repos/' + lock.repository).full_name, pkg.agentsUpstream.upstreamRepository);
  const pages = JSON.parse(execFileSync('gh', ['api', '--paginate', '--slurp', 'repos/' + product + '/releases?per_page=100'], { encoding: 'utf8', timeout: 30000 }));
  const releases = pages.flat().filter(r => !r.draft && r.published_at)
    .sort((a, b) => b.published_at.localeCompare(a.published_at));
  assert.equal(pkg.version, releases[0]?.tag_name.replace(/^v/, '') ?? '0.0.0', 'Último release publicado divergente');
} else {
  assert.equal(args.length, 0, 'Use --tag <tag>, --upstream ou --destinations <fetch> <push>');
}
console.log('PACKAGE_OK ' + pkg.name + '@' + pkg.version);
