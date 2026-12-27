// RevezorAÍ · https://github.com/Axiotrel/revezorai · MPL-2.0
// https://mozilla.org/MPL/2.0/ · RCF § Prevenção local de falta de espaço.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ROOT, atomicJson } from './job-store.mjs';

const GiB = 2 ** 30;
const DAY = 86_400_000;
const LIMIT = 32;
const MAX_STATE = 64 * 1024;
const STATE = 'disk-health.json';
const isBytes = (n: unknown): n is number => Number.isSafeInteger(n) && Number(n) >= 0;
const band = (bytes: number) => bytes < 2 * GiB ? 'critical' : bytes < 8 * GiB ? 'low' : 'ok';
const day = (ms: number) => new Date(ms).toDateString();

type Space = { free: number, total: number };
type Details = { used: number, reserved: number };
type Sample = Space & {
  at: number, reason: 'daily' | 'pressure' | 'recovery', used: number | null, reserved: number | null,
  jobs: number | null, jobsAt: number | null, grype: Awaited<ReturnType<typeof inspectGrype>>
};
type Options = {
  root?: string, local?: string, now?: number,
  space?: (root: string) => Promise<Space>, details?: (root: string) => Promise<Details | null>
};

/** Consulta barata em cada ciclo. O saldo do chamador já desconta reservas. */
async function spaceAt(root: string): Promise<Space> {
  const { bsize, blocks, bavail } = await fs.statfs(root);
  const free = bavail * bsize, total = blocks * bsize;
  if (!isBytes(free) || !isBytes(total) || !total || free > total) throw new Error('Saldo inválido');
  return { free, total };
}

/** Na inspeção detalhada, distingue a reserva do uso real sem estimar pela diferença. */
export async function windowsDetails(root: string): Promise<Details | null> {
  if (process.platform !== 'win32' || !process.env.SystemRoot) return null;
  const volume = path.parse(root).root;
  if (!/^[a-z]:\\$/i.test(volume)) return null;
  const shell = path.join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
  // DISK_SPACE_INFORMATION contém 11 contadores de 64 bits e dois fatores de 32 bits.
  const script = `$ErrorActionPreference='Stop'
Add-Type -Name Disk -Namespace Revezor -MemberDefinition '[System.Runtime.InteropServices.DllImport("kernel32.dll", CharSet=System.Runtime.InteropServices.CharSet.Unicode, ExactSpelling=true)] public static extern int GetDiskSpaceInformationW(string root, [System.Runtime.InteropServices.Out] byte[] data);'
$b=New-Object byte[] 96
if ([Revezor.Disk]::GetDiskSpaceInformationW('${volume}', $b) -ne 0) {exit 1}
$unit=[long][BitConverter]::ToUInt32($b,88)*[BitConverter]::ToUInt32($b,92)
if ($unit -le 0) {exit 1}
[BitConverter]::ToUInt64($b,48)*$unit
[BitConverter]::ToUInt64($b,56)*$unit`;
  const { stdout } = await promisify(execFile)(shell, ['-NoProfile','-NonInteractive','-Command',script],
    { windowsHide:true, timeout:5000, maxBuffer:4096 });
  const [used, reserved] = stdout.trim().split(/\s+/).map(Number);
  return isBytes(used) && isBytes(reserved) ? { used, reserved } : null;
}

/** JSON local pequeno e regular. O monitor não deve abrir um alvo redirecionado. */
async function boundedJson(file: string) {
  const stat = await fs.lstat(file);
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > MAX_STATE) throw new Error('Estado inválido');
  return JSON.parse(await fs.readFile(file, 'utf8'));
}

/** Só entra em diretórios físicos existentes. Ausência de um cache é normal. */
async function child(parent: string, name: string): Promise<string | null> {
  const dest = path.join(parent, name);
  const stat = await fs.lstat(dest).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  if (!stat) return null;
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error('Diretório inseguro');
  return dest;
}

/** Inspeciona somente a estrutura do plugin Grype. Nunca lê o conteúdo das bases. */
export async function inspectGrype(local: string | undefined, now: number) {
  const result = { status:'unavailable', installed:0, downloads:0, count:0, stale:0, staleBytes:0 };
  if (!local || !path.isAbsolute(local) || local.startsWith('\\\\')) return result;
  try {
    if (path.relative(local, await fs.realpath(local))) return result;
    const trunk = await child(local,'trunk');
    const repos = trunk && await child(trunk,'repos');
    if (!repos) return { ...result, status:'absent' };
    result.status = 'ok';
    // Limite global, inclusive para entradas inesperadas. Nenhuma enumeração recursiva.
    let budget = 512;
    const seen = new Set<string>();
    for await (const repo of await fs.opendir(repos)) {
      if (--budget < 0) { result.status = 'partial'; break; }
      if (!/^[0-9a-f]{32}$/i.test(repo.name)) continue;
      try {
        let db: string | null = repos;
        for (const name of [repo.name,'results','grype','grype','db']) {
          db = await child(db, name);
          if (!db) break;
        }
        if (!db) continue;
        for await (const entry of await fs.opendir(db)) {
          if (--budget < 0) { result.status = 'partial'; break; }
          const temp = /^grype-db-download\d+$/.test(entry.name);
          if (!temp && !/^\d+$/.test(entry.name)) continue;
          const dir = await child(db,entry.name);
          if (!dir) continue;
          // A limpeza pode deixar o diretório temporário. Uma versão sem base continua incompleta.
          const file = await fs.lstat(path.join(dir,'vulnerability.db'), { bigint:true }).catch(error => {
            if (temp && error.code === 'ENOENT') return null;
            throw error;
          });
          if (!file) continue;
          const key = file.dev + ':' + file.ino;
          const bytes = Number(file.size);
          if (!file.isFile() || !isBytes(bytes)) { result.status='partial'; continue; }
          if (seen.has(key)) continue;
          seen.add(key);
          if (!temp) { result.installed += bytes; continue; }
          result.downloads += bytes;
          result.count++;
          if (now - Number(file.mtimeMs) >= DAY) { result.stale++; result.staleBytes += bytes; }
        }
      } catch { result.status = 'partial'; }
    }
  } catch { result.status = 'unavailable'; }
  return result;
}

/** Lê apenas o formato limitado da instalação, sem expor campos arbitrários à UI. */
async function history(root: string): Promise<Sample[]> {
  const state = await boundedJson(path.join(root,STATE)).catch(() => null);
  if (state?.version !== 1 || !Array.isArray(state.samples) || state.samples.length > LIMIT) return [];
  return state.samples.filter((s: Sample) => s && isBytes(s.at) && s.at <= 8640000000000000 &&
    isBytes(s.total) && s.total && isBytes(s.free) && s.free <= s.total &&
    ['daily','pressure','recovery'].includes(s.reason) &&
    ['ok','partial','absent','unavailable'].includes(s.grype?.status) &&
    [s.grype.installed,s.grype.downloads,s.grype.count,s.grype.stale,s.grype.staleBytes].every(isBytes) &&
    [s.used,s.reserved,s.jobs,s.jobsAt].every(n => n === null || isBytes(n)));
}

/** A recuperação também estabelece nova referência, para detectar nova perda no mesmo dia. */
function trigger(last: Sample | undefined, now: number, current: Space): Sample['reason'] | null {
  if (!last || day(now) !== day(last.at)) return 'daily';
  if (last.at > now) return null;
  if (last.reason !== 'daily' && now - last.at < 30 * 60_000) return null;
  if (current.total !== last.total || current.free <= last.free - 2 * GiB ||
      (band(current.free) !== band(last.free) && current.free < last.free)) return 'pressure';
  if (current.free >= last.free + 2 * GiB || band(current.free) !== band(last.free)) return 'recovery';
  return null;
}

/** Recusa redirecionamentos também quando o histórico precisa ser reconstruído. */
async function regularOrMissing(file: string) {
  const stat = await fs.lstat(file).catch(error => {
    if (error.code !== 'ENOENT') throw error;
    return null;
  });
  return !stat || (stat.isFile() && stat.nlink === 1);
}

/** Reserva SQLite exclusiva desta inspeção, sem espera. O SO libera a reserva na morte do processo. */
async function claim(root: string) {
  const file = path.join(root,'disk-health.lock.sqlite');
  if (!await regularOrMissing(file)) throw new Error('Lock inválido');
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(file);
  try {
    // Nunca abrir a base da fila nem manter transação de job durante a coleta.
    db.exec('PRAGMA busy_timeout=0; BEGIN IMMEDIATE');
    return db;
  } catch (error) {
    db.close();
    if (error.errcode === 5) return null;
    throw error;
  }
}

/** Inspeção por data ou variação. Só grava quando existe uma nova amostra. */
export async function checkDisk(options: Options = {}) {
  const { root=ROOT, now=Date.now(), local=process.env.LOCALAPPDATA, space=spaceAt, details=windowsDetails } = options;
  try {
    const current = await space(root);
    if (!trigger((await history(root)).at(-1), now, current)) return 'skipped';
    const lock = await claim(root);
    if (!lock) return 'busy';
    try {
      const stateFile = path.join(root,STATE);
      if (!await regularOrMissing(stateFile)) return 'unavailable';
      const samples = await history(root);
      const reason = trigger(samples.at(-1), now, current);
      if (!reason) return 'skipped';
      const [grype, retained, extra] = await Promise.all([
        inspectGrype(local,now),
        boundedJson(path.join(root,'history-cleanup.json')).catch(() => null),
        current.free < 64*1024*1024 ? null : details(root).catch(() => null)
      ]);
      const jobsAt = Date.parse(retained?.checked_at);
      const jobs = isBytes(jobsAt) && isBytes(retained?.retained_delivered_bytes) ? retained.retained_delivered_bytes : null;
      const sample = { ...current, at:now, reason, used:extra?.used ?? null, reserved:extra?.reserved ?? null,
        jobs, jobsAt:jobs === null ? null : jobsAt, grype };
      await atomicJson(stateFile, { version:1, samples:[...samples,sample].slice(-LIMIT) });
      return reason;
    } finally {
      lock.close();
    }
  } catch { return 'unavailable'; }
}

/** Projeção sanitizada do monitor. O saldo ao vivo independe da persistência e da inspeção. */
export async function diskSnapshot({root=ROOT, now=Date.now(), space=spaceAt}: Options = {}) {
  const current = await space(root).catch(() => null);
  const samples = await history(root);
  const last = samples.at(-1), prior = samples.at(-2);
  const comparable = prior && last && prior.total === last.total && prior.at < last.at;
  const delta = (key: 'used' | 'reserved' | 'free') =>
    comparable && last[key] !== null && prior[key] !== null ? last[key] - prior[key] : null;
  const g = last?.grype;
  return {
    free:current?.free ?? null, total:current?.total ?? null, level:current ? band(current.free) : 'unavailable',
    at:last?.at ?? null, outdated: !last || day(last.at) !== day(now) || last.at > now,
    used:last?.used ?? null, reserved:last?.reserved ?? null, jobs:last?.jobs ?? null, jobsAt:last?.jobsAt ?? null,
    priorAt:comparable ? prior.at : null, freeDelta:delta('free'), usedDelta:delta('used'), reservedDelta:delta('reserved'),
    grype:g && {status:g.status, installed:g.installed, downloads:g.downloads, count:g.count, stale:g.stale, staleBytes:g.staleBytes}
  };
}
