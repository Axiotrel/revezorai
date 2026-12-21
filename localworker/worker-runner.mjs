import { promises as fs } from "node:fs";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { serialize, deserialize } from "node:v8";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";
import { runLocalAnalysis, updateModelReceipt, WorkerIncompleteError, SupervisorCheckpointError } from "./worker-core.mjs";
import { getState, setState, jobDir, readJson, atomicText, recordLatency } from "./job-store.mjs";
import { deliver } from "./delivery.mjs";
import { createFailureTrace } from "./evidence-rendering.mjs";
import { withJobControl } from "./job-control.mjs";
import { verifyReservation, promoteNext } from "./serial-queue.mjs";

const id = process.argv[2];
const dir = jobDir(id);
const started = Date.now();
const MAX_AUDIT_LOG_BYTES_K9P = 2 * 1024 * 1024;
const AUDIT_LOG_TAIL_BYTES_K9P = 1024 * 1024;
const execFileAsync = promisify(execFile);
let heartbeat;
let pendingHeartbeat = Promise.resolve();

async function appendAuditK9P(event, at) {
  const file = path.join(dir, "worker.log");
  await fs.appendFile(file, `${at} ${JSON.stringify(event)}\n`);
  const size = (await fs.stat(file)).size;
  if (size <= MAX_AUDIT_LOG_BYTES_K9P) return;
  const handle = await fs.open(file, "r");
  let tail;
  try {
    const buffer = Buffer.alloc(AUDIT_LOG_TAIL_BYTES_K9P);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, size - buffer.length);
    tail = buffer.subarray(0, bytesRead).toString("utf8");
  } finally { await handle.close(); }
  tail = tail.slice(tail.indexOf("\n") + 1);
  await atomicText(file, `${new Date().toISOString()} ${JSON.stringify({ phase: "log_compacted", reason: "Limite do log atingido; eventos recentes preservados.", prior_bytes: size })}\n${tail}`);
}

async function gitEvidenceK9P(repo) {
  let evidence;
  try {
    const { stdout } = await execFileAsync("git", ["-C", repo, "status", "--short", "--branch"], { windowsHide: true, timeout: 15_000, maxBuffer: 2 * 1024 * 1024 });
    evidence = stdout.trimEnd();
  } catch (error) { evidence = `Indisponível: ${String(error?.message ?? error)}`; }
  const at = new Date().toISOString();
  await atomicText(path.join(dir, "git-status.txt"), `${at}\n${evidence}\n`);
  return `ESTADO GIT DETERMINÍSTICO (${at}; prevalece se houver divergência):\n${evidence}\n`;
}

async function main() {
  const request = await readJson(path.join(dir, "request.json"));
  await verifyReservation(id,request);
  const initial = await withJobControl(id, async () => {
    const current = await getState(id);
    if (current.status !== "QUEUED") return null;
    if (await fs.stat(path.join(dir,"cancel-request.json")).then(()=>true,error=>{if(error.code!=="ENOENT")throw error;return false;})) return null;
    const now = new Date().toISOString();
    const next = current.phase === "recovering" ?
      { ...current, status:"RUNNING", pid:process.pid, runner_started_at:now, heartbeat_at:now, phase:"restoring" } :
      { ...current, status: "RUNNING", pid: process.pid, started_at: new Date().toISOString(), heartbeat_at: new Date().toISOString(), last_event_at: null, phase: "starting", step: 0, event_count: 0, completed_tools: 0, failed_tools: 0, prompt_tokens_observed: 0, output_tokens_observed: 0, generation_ms_observed: 0, context_compactions: 0, context_limit_tokens: null };
    await setState(id, next);
    return next;
  });
  if (!initial) return;
  process.env.LOCAL_WORKER_JOB_ID = id;
  let state = initial;
  const failureTrace = createFailureTrace();
  heartbeat = setInterval(() => {
    pendingHeartbeat = pendingHeartbeat.then(async () => {
      try {
        const cpu = process.cpuUsage();
        state = { ...state, heartbeat_at: new Date().toISOString(), cpu_user_ms: Math.round(cpu.user / 1000), cpu_system_ms: Math.round(cpu.system / 1000), rss_bytes: process.memoryUsage().rss };
        await setState(id, state);
      }
      catch (error) {
        try { await fs.appendFile(path.join(dir, "worker.log"), `${new Date().toISOString()} heartbeat: ${error}\n`); }
        catch {}
      }
    });
  }, 30_000);
  try {
  const launch = { version: 1, runId: id, repoPath: request.repoPath, autonomous: false,
    dispatch: { runId: id, jobId: id, threadId: request.thread_id } };
  const runtime = {};
  for (const name of ["worker-core.mjs", "delegation-policy.mjs", "context-manager.mjs", "progress-guard.mjs", "governance.mjs", "governance.lock.json", "AGENTS.md"]) {
    const bytes = await fs.readFile(path.join(path.dirname(fileURLToPath(import.meta.url)), name));
    runtime[name] = createHash("sha256").update(bytes).digest("hex");
  }
  const receipt = { schema: 1, node: process.version, files: runtime,
    execution: request.command_sequence?.length ? 'command_sequence' : 'model_requested',
    requested_model: null, options_sent: null, reported_model: null, loaded_model_sample: null };
  const saveReceipt = () => atomicText(path.join(dir, "runtime.json"), JSON.stringify(receipt, null, 2));
    const checkpointFile = path.join(dir,"resume.json");
    const hash = value => createHash("sha256").update(value).digest("hex");
    const binding = hash(JSON.stringify({id,request,runtime,node:process.version}));
    let saved = null;
    if (initial.phase === "restoring") {
      const data = await readJson(checkpointFile);
      if (!initial.checkpoint || data.binding !== binding || hash(JSON.stringify(data)) !== initial.checkpoint)
        throw new SupervisorCheckpointError("NEEDS_SUPERVISOR: checkpoint divergente do pedido ou runtime.");
      saved = deserialize(Buffer.from(data.payload,"base64"));
      Object.assign(receipt,await readJson(path.join(dir,"runtime.json")));
    }
    const persistence = { saved, async save(snapshot) {
      const data = {binding,payload:serialize(snapshot).toString("base64")};
      await atomicText(checkpointFile,JSON.stringify(data));
      pendingHeartbeat = pendingHeartbeat.then(async () => {
        state = {...state,checkpoint:hash(JSON.stringify(data)),checkpoint_step:snapshot.step+1};
        await setState(id,state);
      });
      await pendingHeartbeat;
    }};
    await saveReceipt();
    if (request.mode === "write" && !request.command_sequence?.length && request.dispatch_progress_version !== 1) {
      throw new WorkerIncompleteError("WORKER_INCOMPLETE: provedor MCP anterior à guarda de recorrência. Nenhuma inferência ou edição iniciada. Use a ponte instalada atual ou recarregue o provedor antes de novo despacho.");
    }
    const result = await runLocalAnalysis(request.repoPath, request.task, request.mode, async event => {
      const at = new Date().toISOString();
      await appendAuditK9P(event, at);
      failureTrace.observe(event);
      if (await updateModelReceipt(receipt, event)) {
        try { await saveReceipt(); }
        catch {
          await appendAuditK9P({ phase: "runtime_receipt_write_failed", source_event: event.phase }, at).catch(() => {});
        }
      }
      pendingHeartbeat = pendingHeartbeat.then(async () => {
        // A ferramenta só é chamada após a invalidação durável. Um crash
        // dentro de um efeito não pode ser confundido com espera de modelo.
        if (event.phase === "tool" || event.phase === "completion_verified") state.checkpoint = null;
        state = { ...state, last_event_at: at, phase: event.phase, step: event.step ?? state.step,
          model_attempt: ["ollama_request","ollama_progress"].includes(event.phase)?event.attempt:null,
          tool: event.tool ?? state.tool, resource: event.resource ?? state.resource,
          event_count: state.event_count + 1,
          completed_tools: state.completed_tools + Number(event.phase === "tool_result" && event.outcome === "ok"),
          failed_tools: state.failed_tools + Number(event.phase === "tool_result" && event.outcome !== "ok"),
          context_compactions: event.phase === "context_compacted" ? event.compaction_count : state.context_compactions,
          context_limit_tokens: event.phase === "context_compacted" ? event.context_limit_tokens :
            event.phase === "ollama_request" && Number.isSafeInteger(event.options_sent?.num_ctx) ? event.options_sent.num_ctx : state.context_limit_tokens,
          prompt_tokens_observed: state.prompt_tokens_observed + (event.phase === "ollama_response" ? Number(event.prompt_tokens) || 0 : 0),
          output_tokens_observed: state.output_tokens_observed + (event.phase === "ollama_response" ? Number(event.output_tokens) || 0 : 0),
          generation_ms_observed: state.generation_ms_observed + (event.phase === "ollama_response" ? Number(event.eval_duration_ms) || 0 : 0) };
        await setState(id, state);
      });
      await pendingHeartbeat;
    }, request.authorized_commands ?? [], request.expect_changes ?? (request.mode === "write"), request.required_change_paths ?? [], request.mode === "write" && request.commit_policy !== "supervisor", 0, undefined, request, null, launch, persistence);
    await atomicText(path.join(dir,"result.pending"),result);
    const gitEvidence = await gitEvidenceK9P(request.repoPath);
    clearInterval(heartbeat);
    await pendingHeartbeat;
    await atomicText(path.join(dir, "result.md"), `${result}\n\n${gitEvidence}`);
    if ((await getState(id)).status !== "CANCELLED") await setState(id, { ...state, status: "COMPLETED", phase: "completed", completed_at: new Date().toISOString(), heartbeat_at: new Date().toISOString() });
  } catch (error) {
    clearInterval(heartbeat);
    await pendingHeartbeat.catch(() => {});
    // Uma conclusão já persistida prevalece sobre falha na coleta Git.
    // O watchdog promove o resultado após a saída do runner.
    if (await fs.stat(path.join(dir,"result.pending")).then(()=>true,()=>false)) throw error;
    const kind = error instanceof SupervisorCheckpointError ? 'NEEDS_SUPERVISOR' : error instanceof WorkerIncompleteError ? "WORKER_INCOMPLETE" : "WORKER_INFRA_ERROR";
    const message = `${kind}: ${String(error?.stack ?? error)}`;
    const evidence = await gitEvidenceK9P(request.repoPath).catch(error => `ESTADO GIT DETERMINÍSTICO indisponível: ${String(error?.message ?? error)}`);
    const diagnostic = failureTrace.render(kind, state, Date.now() - started);
    await atomicText(path.join(dir, "error.txt"), `${message}\n\n${diagnostic}\n\n${evidence}\n`);
    if ((await getState(id)).status !== "CANCELLED") await setState(id, { ...state, status: "FAILED", phase: "failed", error_kind: kind,
      ...(error?.failure_code === "NO_PROGRESS" ? {failure_code:"NO_PROGRESS"} : {}), completed_at: new Date().toISOString() });
  }
  for (const file of ["resume.json","result.pending"]) await fs.rm(path.join(dir,file),{force:true}).catch(()=>{});
  await recordLatency((Date.now() - Date.parse(initial.started_at)) / 1000);
  await promoteNext().catch(error=>console.error('Promoção da fila: '+error.message));
  await deliver(id);
}

main().catch(async error => {
  try { await fs.appendFile(path.join(dir, "worker.log"), `${new Date().toISOString()} runner: ${error?.stack ?? error}\n`); }
  catch {}
  process.exitCode = 1;
});
