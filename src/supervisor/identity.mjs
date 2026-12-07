import path from 'node:path';
import { realpath, lstat } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';
import { createZstdDecompress } from 'node:zlib';
import { DatabaseSync } from 'node:sqlite';
import { digest } from './core.mjs';

// accountKey identifica os eventos existentes. O vínculo com o login tem versão própria.
export function principalHash(response     ) {
  if (response?.account?.type !== 'chatgpt') throw Error('CHATGPT_LOGIN_REQUIRED');
  const ids = [response.userId, response.workspaceRouting?.chatgptAccountId];
  if (!ids.every(id => typeof id === 'string' && id.trim())) throw Error('ACCOUNT_IDS_UNAVAILABLE');
  return digest(['codex-chatgpt-principal-v1', ...ids]);
}

export function verifyAccount(config     , response     ) {
  const principal = principalHash(response);
  if (config.accountBinding?.version !== 1 || config.accountBinding.principal !== principal ||
      !/^[0-9a-f]{64}$/.test(config.accountKey ?? '')) throw Error('ACCOUNT_BINDING_MISMATCH');
  return config.accountKey;
}

const normalPath = (value        ) => path.resolve(value.replace(/^\\\\\?\\/, '')).toLowerCase();

// Somente migração. Compara o recibo legado com metadados efetivamente registrados
// pelo Codex. Nenhum catálogo de planos, dado de cobrança ou texto do chat é utilizado.
async function historicalMatch(config     , file        , email        , receipt        ) {
  const home = await realpath(config.codexHome);
  const actual = await realpath(file);
  const relative = path.relative(home, actual);
  const name = path.basename(actual);
  if (normalPath(actual) !== normalPath(file) ||
      !['sessions','archived_sessions'].includes(relative.split(path.sep)[0]) ||
      ![config.threadId+'.jsonl',config.threadId+'.jsonl.zst'].some(suffix => name.endsWith('-'+suffix)) ||
      !(await lstat(actual)).isFile()) throw Error('LEGACY_HISTORY_UNVERIFIABLE');
  const input = createReadStream(actual);
  const decoded = name.endsWith('.zst') ? createZstdDecompress() : input;
  if (decoded !== input) {
    input.on('error', error => decoded.destroy(error));
    input.pipe(decoded);
  }
  const lines = createInterface({input: decoded, crlfDelay: Infinity});
  try {
    for await (const line of lines) {
      if (!line.includes('"token_count"')) continue;
      const entry = JSON.parse(line);
      const planType = entry.payload?.rate_limits?.plan_type;
      if (entry.type !== 'event_msg' || entry.payload?.type !== 'token_count' || typeof planType !== 'string') continue;
      // As duas serializações históricas do RPC diferem somente na ordem dos campos.
      if ([{type:'chatgpt',email,planType},{email,planType,type:'chatgpt'}].some(value => digest(value) === receipt)) return true;
    }
    return false;
  } finally { lines.close(); decoded.destroy(); input.destroy(); }
}

export async function installationBinding(config     , previous     , response     ) {
  const principal = principalHash(response);
  const db = new DatabaseSync(path.join(config.codexHome, 'state_5.sqlite'), {readOnly:true});
  let creator     ;
  try {
    creator = db.prepare('SELECT cwd, creator_user_id, creator_account_id, rollout_path FROM threads WHERE id=?').get(config.threadId);
  } finally { db.close(); }
  if (!creator || normalPath(creator.cwd) !== normalPath(config.repoPath)) throw Error('TARGET_MISMATCH');
  if (creator.creator_user_id !== response.userId || creator.creator_account_id !== response.workspaceRouting.chatgptAccountId)
    throw Error('THREAD_CREATOR_MISMATCH');
  if (previous) {
    if (Object.hasOwn(previous, 'accountBinding')) verifyAccount(previous, response);
    else {
      const receipt = previous.accountKey;
      if (typeof receipt !== 'string' || !/^[0-9a-f]{64}$/.test(receipt) || !response.account.email)
        throw Error('LEGACY_ACCOUNT_UNVERIFIED');
      if (digest(response.account) !== receipt &&
          !await historicalMatch(config, creator.rollout_path, response.account.email, receipt)) throw Error('LEGACY_ACCOUNT_UNVERIFIED');
    }
  }
  return {accountKey: previous ? previous.accountKey : principal, accountBinding: {version:1, principal}};
}
