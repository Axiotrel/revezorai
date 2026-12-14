import { readFileSync, existsSync, realpathSync } from 'node:fs';
import { createHash, randomUUID } from 'node:crypto';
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

function runClient([mode, ...args]) {
  if (mode === '--load' && args.length === 1) {
    let descriptor;
    try {
      descriptor = readFileSync(3, 'utf8');
    } catch (cause) {
      if (cause.code !== 'EBADF') throw new Error('Falha na leitura do descritor 3 do anfitrião. Confira o lançamento antes de usar a integração.', { cause });
      throw Error('Este processo não recebeu o descritor 3 do anfitrião. O despacho pelo MCP nativo usa local_analyze com o chat e a raiz atuais, sem pedir vinculação. Aplique os módulos já entregues pelo cliente, se houver.');
    }
    let launch;
    try { launch = JSON.parse(descriptor); }
    catch { throw Error('JSON inválido no descritor 3 do anfitrião. Confira o lançamento antes de usar a integração.'); }
    const result = openGovernance(args[0]).rules(launch, process.cwd());
    console.log(JSON.stringify(result));
    return;
  }
  if (mode !== '--session-start' || (args.length !== 2 && args.length !== 3)) {
    throw Error('Use --load <diretório oficial> ou --session-start <UUID do chat designado> <raiz designada> [diretório oficial]');
  }
  // A designação é fixa na configuração de hook aprovada pelo usuário.
  // O evento real do cliente fornece somente a identidade corrente e o cwd.
  const [threadId, repository, directory] = args;
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(threadId) || !path.isAbsolute(repository)) {
    throw Error('A configuração do hook exige UUID de conversa e raiz absoluta.');
  }
  let event;
  try { event = JSON.parse(readFileSync(0, 'utf8')); }
  catch { throw Error('Evento SessionStart ausente ou ilegível.'); }
  if (event?.hook_event_name !== 'SessionStart' || typeof event.session_id !== 'string' || !event.session_id) {
    throw Error('Evento incompatível com SessionStart.');
  }
  if (event.session_id !== threadId || event.source === 'fork') return;
  if (!['startup', 'resume', 'clear', 'compact'].includes(event.source) ||
      event.agent_id != null || event.agent_type != null || event.dispatch != null || event.autonomous != null ||
      event.supervisor != null || typeof event.cwd !== 'string' || !path.isAbsolute(event.cwd) ||
      path.relative(realpathSync.native(process.cwd()), realpathSync.native(event.cwd)) !== '') {
    throw Error('Evento SessionStart sem vínculo inequívoco com a execução.');
  }
  const runId = randomUUID();
  const launch = { version: 1, runId, repoPath: event.cwd, autonomous: false, supervisor: { runId, threadId } };
  const selected = openGovernance(directory).rules(launch, repository);
  console.log(JSON.stringify({ hookSpecificOutput: { hookEventName: 'SessionStart',
    additionalContext: selected.rules.join('\n\n') } }));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    runClient(process.argv.slice(2));
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
