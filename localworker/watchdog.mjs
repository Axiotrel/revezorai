import { promises as fs } from "node:fs";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { activeJob, listJobs, jobDir, getState, setState, alive, readJson, readDelivery, atomicText, atomicJson, pruneJobHistory } from "./job-store.mjs";
import { deliver, notify, causalDeliveryCandidateC9R, restoreQueuedCallback } from "./delivery.mjs";
import { pendingReceipts, parseQueueReceipt } from "./receipts.mjs";
import { withJobControl, terminateRunner } from "./job-control.mjs";
import { checkDisk } from "./disk-health.mjs";
import { ensureMonitor } from "./monitor.mjs";
import { ensureMcpRegistration } from "./mcp-config.mjs";

const ORPHAN_GRACE_MS_W8K = 120_000;
function staleRunner(state,now=Date.now()){
  const at=[state.heartbeat_at,state.runner_started_at,state.started_at,state.created_at].map(Date.parse).find(Number.isFinite);
  return at!=null && now-at>ORPHAN_GRACE_MS_W8K;
}
const execFileAsync = promisify(execFile);

async function runnerDiagnosticW8K(dir) {
  const file = path.join(dir, "runner-stderr.log");
  try {
    const info = await fs.stat(file);
    const handle = await fs.open(file, "r");
    try {
      const size = Math.min(2048, info.size);
      const buffer = Buffer.alloc(size);
      const { bytesRead } = await handle.read(buffer, 0, size, info.size - size);
      return buffer.subarray(0, bytesRead).toString("utf8").trim();
    } finally { await handle.close(); }
  } catch { return ""; }
}

async function captureGitEvidence(dir) {
  const request = await readJson(path.join(dir, "request.json"));
  const checkedAt = new Date().toISOString();
  let status;
  try {
    const { stdout } = await execFileAsync("git", ["-C", request.repoPath, "status", "--short", "--branch"], {
      windowsHide: true, timeout: 10_000, maxBuffer: 2 * 1024 * 1024,
    });
    status = stdout.trimEnd();
  } catch (error) { status = `Indisponível: ${String(error?.message ?? error).slice(0, 300)}`; }
  await atomicText(path.join(dir, "git-status.txt"), `${checkedAt}\n${status}\n`);
  return `ESTADO GIT DETERMINÍSTICO (${checkedAt}; alterações parciais preservadas):\n${status}\n`;
}

// Manter a reserva SQLite. Só um reconciliador troca o dono do job.
// Verificar a fila fora de withJobControl (a promoção adquire os locks nessa ordem).
async function recoverRunner(id, observed) {
  const dir = jobDir(id);
  const {verifyReservation,launchReserved} = await import("./serial-queue.mjs");
  await verifyReservation(id,await readJson(path.join(dir,"request.json")));
  const launch = await withJobControl(id,async () => {
    const current = await getState(id);
    if (current.job_id !== id || current.status !== observed.status || current.pid !== observed.pid ||
        current.heartbeat_at !== observed.heartbeat_at || current.checkpoint !== observed.checkpoint ||
        current.last_event_at !== observed.last_event_at || !current.checkpoint ||
        (await readDelivery(id)).status !== "PENDING") return false;
    const files = await fs.readdir(dir);
    if (files.some(f=>["result.md","result.pending","error.txt","cancel-request.json"].includes(f))) return false;
    if (alive(current.pid)) {
      if (!staleRunner(current) || !await terminateRunner(id,current)) return false;
    }
    const fresh = await getState(id);
    if (fresh.status !== current.status || fresh.checkpoint !== current.checkpoint ||
        (await fs.readdir(dir)).some(f=>["result.md","result.pending","error.txt","cancel-request.json"].includes(f))) return false;
    const now = new Date().toISOString();
    if ((fresh.recovery_count??0)>=3) {
      await atomicText(path.join(dir,"error.txt"),"WORKER_INFRA_ERROR: três recuperações interrompidas. Checkpoint preservado.\n"+await captureGitEvidence(dir));
      await setState(id,{...fresh,status:"FAILED",phase:"failed",error_kind:"WORKER_INFRA_ERROR",completed_at:now,recovered_from:"recovery-limit"});
      return false;
    }
    await setState(id,{...fresh,status:"QUEUED",phase:"recovering",pid:null,heartbeat_at:now,
      recovery_count:(fresh.recovery_count??0)+1,previous_pid:fresh.pid,recovery_at:now});
    return true;
  });
  if (launch) await launchReserved(id);
  return {status:launch?"RECOVERING":"RECHECK",reconciled:launch};
}

export async function reconcileJob(id, pending, {dispatch=true}={}) {
    const now = Date.now();
    const dir = jobDir(id);
    const state = await getState(id);
    if (state.status==='QUEUED' && state.phase==='waiting') {
      const {confirmedWaiting} = await import('./serial-queue.mjs');
      if (await confirmedWaiting(id)) return {status:'QUEUED',reconciled:false};
    }
    if (state.status === "CANCELLED") return { status: "SUPPRESSED_CANCELLED", reconciled: false };
    if (await fs.stat(path.join(dir, "cancel-request.json")).then(() => true).catch(() => false)) return { status: "CANCEL_REQUESTED", reconciled: false };
    if (["QUEUED", "RUNNING"].includes(state.status)) {
      const expired=staleRunner(state,now);
      const gone=state.status==="RUNNING" && Number.isSafeInteger(state.pid) && state.pid>0 && !alive(state.pid);
      const terminalFile=async()=> (await fs.readdir(dir)).some(name=>["result.pending","result.md","error.txt"].includes(name));
      // Um travamento depois de invalidar o checkpoint não pode prender a
      // fila inteira. Encerrar só o runner identificado e reler os recibos
      // depois da saída. Nunca reiniciar uma ferramenta em trânsito.
      if (state.status==="RUNNING" && expired && alive(state.pid) && (!state.checkpoint || await terminalFile())) {
        const {verifyReservation}=await import("./serial-queue.mjs");
        await verifyReservation(id,await readJson(path.join(dir,"request.json")));
        const stopped=await withJobControl(id,async()=>{
          const current=await getState(id);
          if (current.job_id!==id || current.status!=="RUNNING" || current.pid!==state.pid ||
              current.heartbeat_at!==state.heartbeat_at || current.last_event_at!==state.last_event_at ||
              current.checkpoint!==state.checkpoint || (current.checkpoint && !await terminalFile()) || (await readDelivery(id)).status!=="PENDING" ||
              (await fs.readdir(dir)).includes("cancel-request.json")) return false;
          return terminateRunner(id,current);
        });
        if (!stopped) return {status:"RECHECK",reconciled:false};
        return reconcileJob(id,pending,{dispatch});
      }
      if (state.status==="RUNNING" && !alive(state.pid) && await fs.stat(path.join(dir,"result.pending")).then(()=>true,()=>false)) {
        await withJobControl(id,async()=>{
          const fresh=await getState(id);
          if (fresh.status!=="RUNNING" || fresh.pid!==state.pid || (await fs.readdir(dir)).includes("cancel-request.json")) return;
          if (!(await fs.readdir(dir)).includes("result.md")) {
            const result=await fs.readFile(path.join(dir,"result.pending"),"utf8");
            await atomicText(path.join(dir,"result.md"),result+"\n\n"+await captureGitEvidence(dir));
          }
          await setState(id,{...fresh,status:"COMPLETED",phase:"completed",completed_at:new Date().toISOString(),recovered_from:"result.pending"});
          await fs.rm(path.join(dir,"result.pending"),{force:true});
          await fs.rm(path.join(dir,"resume.json"),{force:true});
        });
      } else if (state.status === "RUNNING" && !alive(state.pid) && await fs.stat(path.join(dir, "result.md")).then(() => true).catch(() => false)) {
        if (!(await fs.stat(path.join(dir, "git-status.txt")).then(() => true).catch(() => false))) {
          const git = await captureGitEvidence(dir);
          await fs.appendFile(path.join(dir, "result.md"), `\n${git}`);
        }
        await setState(id, { ...state, status: "COMPLETED", phase: "completed", completed_at: new Date().toISOString(), recovered_from: "result.md" });
      } else if (state.status === "RUNNING" && !alive(state.pid) && await fs.stat(path.join(dir, "error.txt")).then(() => true).catch(() => false)) {
        if (!(await fs.stat(path.join(dir, "git-status.txt")).then(() => true).catch(() => false))) {
          const git = await captureGitEvidence(dir);
          await fs.appendFile(path.join(dir, "error.txt"), `\n${git}`);
        }
        const error = await fs.readFile(path.join(dir, "error.txt"), "utf8");
        const kind = error.startsWith("NEEDS_SUPERVISOR") ? "NEEDS_SUPERVISOR" : error.startsWith("WORKER_INCOMPLETE") ? "WORKER_INCOMPLETE" : "WORKER_INFRA_ERROR";
        await setState(id, { ...state, status: "FAILED", phase: "failed", error_kind: kind, completed_at: new Date().toISOString(), recovered_from: "error.txt" });
      } else if ((expired || gone) && state.checkpoint &&
          (state.status==="RUNNING" || state.phase==="recovering")) {
        return recoverRunner(id,state);
      } else if ((expired || gone) && !alive(state.pid)) {
        const closed = await withJobControl(id,async()=>{
          const current=await getState(id);
          if(current.status!==state.status || current.pid!==state.pid || current.checkpoint ||
              current.heartbeat_at!==state.heartbeat_at || current.last_event_at!==state.last_event_at ||
              alive(current.pid) || await terminalFile() || (await fs.readdir(dir)).includes("cancel-request.json")) return false;
          const git = await captureGitEvidence(dir);
          const diagnostic = await runnerDiagnosticW8K(dir);
          await atomicText(path.join(dir, "error.txt"), `WORKER_INFRA_ERROR: runner ausente sem checkpoint seguro; alterações parciais preservadas.\nÚltimo evento: ${state.last_event_at ?? "indisponível"}; heartbeat: ${state.heartbeat_at ?? "indisponível"}; PID: ${state.pid ?? "indisponível"}.\n${diagnostic ? `Diagnóstico stderr do runner (cauda):\n${diagnostic}\n` : "stderr do runner indisponível.\n"}\n${git}`);
          await setState(id, { ...current, status: "FAILED", phase: "failed", error_kind: "WORKER_INFRA_ERROR", completed_at: new Date().toISOString(), recovered_from: "runner-orphaned" });
          return true;
        });
        if(!closed) return {status:"RECHECK",reconciled:false};
      } else return { status: state.status, reconciled: false };
    }
    const delivery = await readDelivery(id);
    // local_result e local_status nunca iniciam envio nem navegação.
    if (!dispatch) return {status:delivery.status,reconciled:false};
    if (pending?.size && delivery.status === "QUEUED_TO_CHAT" && !delivery.activation &&
        pending.has(parseQueueReceipt(delivery.acknowledgement ?? "",delivery.thread_id))) {
      await restoreQueuedCallback(id,pending);
      return { status:delivery.status, reconciled:true };
    }
    if (delivery.status === "STARTED" && !alive(delivery.pid)) {
      await atomicText(path.join(dir, "delivery-error.txt"), "Envio ao chat iniciado; processo de entrega ausente. Estado ambíguo: sem retry automático.\n");
      await atomicJson(path.join(dir, "delivery.json"), { status: "AMBIGUOUS", reason: "entrega interrompida após início do envio ao chat" });
      await notify("RevezorAÍ · Entrega ambígua", `Job ${id}: inspecione o chat antes de qualquer nova tentativa.`, "error");
      return { status: "AMBIGUOUS", reconciled: true };
    }
    if (!["PENDING","WAITING_ORIGIN_TURN"].includes(delivery.status) && !causalDeliveryCandidateC9R(delivery)) return { status: delivery.status, reconciled: false };
    const lock = path.join(dir, "delivery.lock");
    try {
      const held = await readJson(lock);
      if (alive(held.pid)) return { status: "LOCKED", reconciled: false };
      await fs.rm(lock, { force: true });
    } catch (error) {
      if (error?.code !== "ENOENT") {
        const stat = await fs.stat(lock).catch(() => null);
        if (!stat || now - stat.mtimeMs < ORPHAN_GRACE_MS_W8K) return { status: "LOCKED", reconciled: false };
        await fs.rm(lock, { force: true });
      }
    }
    return deliver(id);
}

// Recuperação e promoção não dependem da UI, de consultas MCP ou de entrega ao Desktop.
export async function serviceQueue(){
  const id=await activeJob();
  if(id) await reconcileJob(id,undefined,{dispatch:false});
  const {promoteNext}=await import("./serial-queue.mjs");
  await promoteNext();
}

async function main() {
  try { await serviceQueue(); } catch(error){ console.error("Fila ativa: "+error.message); }
  if (process.env.LOCAL_DISABLE_MCP_REPAIR !== "1") {
    try {
      const config = await readJson(path.join(path.dirname(fileURLToPath(import.meta.url)), "config.json"));
      if (config.codex_config) {
        const registration = await ensureMcpRegistration({ configPath: config.codex_config });
        if (registration.status === "REPAIRED") console.error("MCP localworker restaurado; novas sessões do Codex devem carregar as ferramentas.");
      }
    } catch (error) { console.error(`MCP localworker: ${error?.message ?? error}`); }
  }
  try { await ensureMonitor(); } catch (error) { console.error(`monitor: ${error?.message ?? error}`); }
  let pending;
  try { pending = pendingReceipts(process.env.LOCAL_CODEX_HOME ?? process.env.CODEX_HOME ?? path.join(os.homedir(),".codex")); }
  catch (error) { console.error("Fila do Desktop indisponível para confirmar retomadas: "+error.message); }
  for (const id of await listJobs()) {
    try { await reconcileJob(id,pending); }
    catch (error) { console.error(`watchdog ${id}: ${error?.stack ?? error}`); }
  }
  try { const {promoteNext} = await import('./serial-queue.mjs'); await promoteNext(); }
  catch (error) { console.error('Fila: '+error.message); }
  try { await pruneJobHistory(); }
  catch (error) { console.error(`history cleanup: ${error?.stack ?? error}`); }
  await checkDisk();
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
