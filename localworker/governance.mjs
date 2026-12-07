import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { compileFunction } from 'node:vm';

const here = path.dirname(fileURLToPath(import.meta.url));
const lock = JSON.parse(readFileSync(path.join(here, 'governance.lock.json'), 'utf8'));
const requireNative = createRequire(import.meta.url);

function defaultDirectory() {
  const config = JSON.parse(readFileSync(path.join(here, 'config.json'), 'utf8'));
  if (config.governance_dir) return config.governance_dir;
  // Trabalho na fonte ou em src/. A instalação sempre registra o diretório do perfil.
  const roots = ['..', '../..'].map(parent => path.resolve(here, parent, '.ia.rules/resources/execution-role'));
  return roots.find(root => existsSync(root)) ?? roots[0];
}

export function openGovernance(directory = defaultDirectory()) {
  function verified(name) {
    const expected = lock.files[name];
    if (!expected || !path.isAbsolute(directory)) throw Error('Referência de governança inválida');
    const file = path.join(directory, name);
    try {
      const source = readFileSync(file, 'utf8').replaceAll('\r\n', '\n');
      if (createHash('sha256').update(source).digest('hex') !== expected) throw Error('SHA-256 divergente');
      return source;
    } catch (cause) {
      throw new Error(`WORKER_INFRA_ERROR: governança ${lock.repository}@${lock.revision}, ${file}: ${cause.message}. Verifique a distribuição e a instalação.`, { cause });
    }
  }
  // Executa exatamente os bytes conferidos. O require relativo também é vinculado
  // ao módulo verificado, independentemente da resolução de pacotes do consumidor.
  function load(name, dependencies = {}) {
    const mod = { exports: {} };
    const require = id => Object.hasOwn(dependencies, id) ? dependencies[id] : requireNative(id);
    compileFunction(verified(name), ['module', 'require', '__dirname'], { filename: path.join(directory, name) })(mod, require, directory);
    return mod.exports;
  }
  const route = load('route.js');
  return {
    operations: () => load('operations.js', { './route.js': route }),
    rules(launch, repo) {
      const selection = route.resolveExecutionRole(launch, repo);
      if (!selection.role) throw Error(`Atribuição de papel inválida: ${selection.reason}`);
      return { ...selection, rules: selection.modules.map(verified) };
    },
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv.length !== 4 || process.argv[2] !== '--load') throw Error('Use --load <diretório oficial>');
    const launch = JSON.parse(readFileSync(3, 'utf8'));
    const result = openGovernance(process.argv[3]).rules(launch, process.cwd());
    console.log(JSON.stringify(result));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
