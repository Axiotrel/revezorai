import { promises as fs } from "node:fs";
import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { jobDir, getState, readJson, readDelivery, atomicJson, atomicText } from "./job-store.mjs";
import { withJobControl } from "./job-control.mjs";
import { reviewSnapshotQ8S } from "./supervisor-review.mjs";
import { observeContinuityU6C, latestContinuityTurnU6C, callbackReasonU6C, captureContinuityU6C, causalSuspensionC9R } from "./continuity.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
export async function codexCommand() {
  const config = JSON.parse(await fs.readFile(path.join(root, "config.json"), "utf8"));
  const candidates = [
    process.env.LOCAL_CODEX_CMD,
    process.env.CODEX_CLI_PATH,
    config.codex_command,
  ].filter(Boolean);
  for (const directory of (process.env.PATH ?? "").split(path.delimiter).filter(Boolean)) {
    candidates.push(path.join(directory, "codex.exe"));
  }
  const appBin = path.join(process.env.LOCALAPPDATA ?? path.join(os.homedir(), "AppData", "Local"), "OpenAI", "Codex", "bin");
  for (const entry of await fs.readdir(appBin, { withFileTypes: true }).catch(() => [])) {
    if (entry.isDirectory()) candidates.push(path.join(appBin, entry.name, "codex.exe"));
  }
  for (const candidate of candidates) {
    if (await fs.stat(candidate).then(stat => stat.isFile()).catch(() => false)) return candidate;
  }
  throw Object.assign(new Error("codex.exe ausente: configuração, PATH e instalação do Codex Desktop verificados"), { code: "ENOENT" });
}

export async function notify(title, body, kind = "info") {
  if (process.env.LOCAL_DISABLE_NOTIFY === "1") return;
  await new Promise(resolve => {
    const child = spawn("powershell.exe", ["-NoProfile", "-STA", "-ExecutionPolicy", "Bypass", "-File", path.join(root, "notify.ps1"), "-Title", title, "-Body", body.slice(0, 240), "-Kind", kind], { windowsHide: true, stdio: "ignore" });
    child.on("error", () => resolve());
    child.on("exit", () => resolve());
  });
}

export function queueMessage(id, state) {
  const status = state.status === "COMPLETED" ? "concluiu" : `terminou com ${state.status}`;
  const dir = jobDir(id);
  return [
    `Retome a tarefa original neste mesmo chat. O localWorker do job ${id} ${status}.`,
    "Consulte local_result uma única vez e faça revisão proporcional ao risco. COMPLETED registra o término técnico da execução; command_sequence não usa inferência. Confira se a solicitação foi de fato executada antes de concluir o chat.",
    "Após receber e concluir a revisão, registre a qualidade Q8S por local_review com o recibo retornado, sem nova inferência; nota não deriva do status. Sem exame suficiente ou recibo, preserve pendência explícita, sem nota inventada nem repetir local_result.",
    "Se uma implementação obrigatória terminou sem alterações, preserve a exploração e segmente a execução pendente. Para nova delegação cognitiva, use expect_changes=true.",
    "Compare afirmações sobre o estado Git com a seção ESTADO GIT DETERMINÍSTICO do resultado e corrija qualquer divergência.",
    `Se o transporte MCP estiver fechado, leia apenas os artefatos persistidos em ${dir} (state.json e result.md ou error.txt) para obter o resultado, sem reiniciar a análise.`,
    "Se houver WORKER_INFRA_ERROR, identifique o estágio, a causa e os efeitos preservados. Aplique o módulo oficial do Supervisor para diagnóstico e encaminhamento na raiz competente.",
    "Não reinicie este job. Uma nova unidade exige correção material verificável e deve preservar os resultados parciais. Na manutenção da fonte, o provedor verifica SW-HYBRID e o vínculo do escopo.",
  ].join(" ");
}

const codexHomeU6C = () => process.env.LOCAL_CODEX_HOME ?? process.env.CODEX_HOME ?? path.join(os.homedir(),".codex");
async function assertCallbackU6C(request,id) {
  let reason;
  let lease, turn;
  try {
    const authorization = await readJson(path.join(jobDir(id),"delivery-authorization.json")).catch(error=>{if(error.code==="ENOENT")return null;throw error;});
    if(authorization && (authorization.job_id!==id || authorization.thread_id!==request.thread_id || authorization.repoPath!==request.repoPath))throw Error("CALLBACK_AUTHORIZATION_TARGET_MISMATCH");
    lease=authorization?.continuity ?? request.continuity;
    const observation=await observeContinuityU6C();
    turn=latestContinuityTurnU6C(codexHomeU6C(),request.thread_id,request.repoPath);
    reason=callbackReasonU6C(lease,observation,turn);
    if (!reason && !["completed","failed","inProgress"].includes(turn.status)) reason="ORIGIN_TURN_UNVERIFIABLE";
  } catch { reason="CALLBACK_AUTHORIZATION_UNVERIFIABLE"; }
  if(reason)throw Object.assign(new Error(reason),{code:"USER_PAUSED"});
  // O Desktop consome a mensagem depois do turno. Antes desse ponto ela
  // não é revogável pelo CLI, mesmo que a revisão termine neste turno.
  if (turn.status==="inProgress") throw Object.assign(new Error("ORIGIN_TURN_ACTIVE"),{code:"WAITING_ORIGIN_TURN"});
  return lease;
}

// Chamadas sob withJobControl, compartilhado com a gravação da revisão.
// O recibo sozinho ainda não comprova que o Supervisor examinou o retorno.
async function reviewedCallback(id) {
  const review=await reviewSnapshotQ8S(id);
  if (review.status==="UNAVAILABLE") throw Error("Q8S indisponível. Callback preservado sem ativação.");
  if (review.status!=="ASSESSED" || !review.assessment) return null;
  return {status:"SUPPRESSED_REVIEWED",reviewed_at:review.assessment.reviewed_at,
    revision:review.assessment.revision,receipt_id:review.receipt_id};
}

async function waitForTurn(file,current,request) {
  const waiting={...current,status:"WAITING_ORIGIN_TURN",not_sent:true,thread_id:request.thread_id,
    deferred_at:current.deferred_at??new Date().toISOString()};
  await atomicJson(file,waiting);
  return waiting;
}

// O watchdog correlaciona a fila que já foi aceita, inclusive recibos anteriores à atualização.
export async function restoreQueuedCallback(id, pending) {
  const {parseQueueReceipt,pendingClientId,pendingQueue} = await import("./receipts.mjs");
  return withJobControl(id,async () => {
    const dir = jobDir(id);
    const receipt = await readDelivery(id);
    if (receipt.status !== "QUEUED_TO_CHAT" || receipt.activation) return;
    const queueId = parseQueueReceipt(receipt.acknowledgement ?? "",receipt.thread_id);
    const threadId = pending.get(queueId);
    if (!threadId || threadId !== receipt.thread_id) return;
    const request = await readJson(path.join(dir,"request.json"));
    if (request.thread_id !== threadId || !["COMPLETED","FAILED"].includes((await getState(id)).status)) return;
    if (await fs.stat(path.join(dir,"cancel-request.json")).then(()=>true).catch(error=>{if(error.code==="ENOENT")return false;throw error;})) return;
    const config = {codexHome:codexHomeU6C(),threadId};
    const messageClientId = pendingClientId(config,queueId);
    if (!messageClientId) return;
    const event = {queueId,messageClientId};
    const file = path.join(dir,"delivery.json");
    const reviewed=await reviewedCallback(id);
    if (reviewed) {
      await atomicJson(file,{...receipt,activation:{...event,...reviewed}});
      return;
    }
    let lease;
    try { lease = await assertCallbackU6C(request,id); }
    catch (error) {
      if (error.code==="WAITING_ORIGIN_TURN") return;
      if (error.code !== "USER_PAUSED") throw error;
      await atomicJson(file,{...receipt,activation:{status:"PAUSED_USER",reason:error.message}});
      return;
    }
    if (!pendingQueue(config,event)) return;
    // Uma interrupção depois da reserva jamais repete a navegação ou o envio.
    const activation = {...event,desktopInstance:lease.desktopInstance,at:new Date().toISOString()};
    await atomicJson(file,{...receipt,activation:{...activation,status:"STARTED"}});
    try {
      const {activateQueuedThread} = await import("./continuity.mjs");
      await activateQueuedThread(threadId,lease);
    } catch (error) {
      await atomicJson(file,{...receipt,activation:{...activation,status:"UNCONFIRMED",reason:String(error.message).slice(-600)}});
      return;
    }
    await atomicJson(file,{...receipt,activation:{...activation,status:"REQUESTED"}});
    // A próxima navegação cede tempo ao Desktop para consumir a entrada deste chat.
    const deadline = Date.now() + 5000;
    while (pendingQueue(config,event) && Date.now() < deadline) await new Promise(done=>setTimeout(done,200));
  });
}

async function queueInChat(request, id, state) {
  const preArgs = process.env.LOCAL_CODEX_PREARGS_JSON ? JSON.parse(process.env.LOCAL_CODEX_PREARGS_JSON) : [];
  if (!Array.isArray(preArgs) || preArgs.some(value => typeof value !== "string")) throw new Error("LOCAL_CODEX_PREARGS_JSON inválido");
  const codexHome = codexHomeU6C();
  const command = await codexCommand();
  async function send(resume: boolean) {
    await assertCallbackU6C(request,id);
    return new Promise<{code: number | null, stdout: string, stderr: string}>((resolve, reject) => {
      const child = spawn(command, [...preArgs,
        "queue", ...(resume ? ["--resume"] : []), "-C", request.repoPath, "--thread", request.thread_id, "--message", queueMessage(id, state),
      ], { windowsHide: true, timeout: 60_000, cwd: request.repoPath, env: { ...process.env, CODEX_HOME: codexHome }, stdio: ["ignore", "pipe", "pipe"] });
      let stdout = "", stderr = "";
      child.stdout.on("data", chunk => { stdout = (stdout + chunk).slice(-2000); });
      child.stderr.on("data", chunk => { stderr = (stderr + chunk).slice(-6000); });
      child.on("error", reject);
      child.on("close", code => resolve({code, stdout: stdout.trim(), stderr: stderr.trim()}));
    });
  }
  let result = await send(true);
  let resume = "REQUESTED";
  // Clap rejeitou a sintaxe antes do despacho. Nenhum outro erro permite segundo envio.
  if (result.code === 2 && !result.stdout && /^error: unexpected argument '--resume' found\s*$/m.test(result.stderr)) {
    result = await send(false);
    resume = "UNSUPPORTED";
  }
  if (result.code !== 0) throw new Error(`codex queue exit ${result.code}: ${result.stderr}`);
  if (/message was queued, but could not resume thread/i.test(result.stderr)) resume = "UNAVAILABLE";
  return {acknowledgement: result.stdout, resume};
}

export async function deliver(id) {
  return withJobControl(id, () => deliverLocked(id));
}

// Somente a recusa causal antiga comprovadamente anterior ao envio é elegível.
// Pausa explícita, legado sem causa, recibo aceito/ambíguo nunca são rearmados.
export const causalDeliveryCandidateC9R = value => value?.status === "PAUSED_USER" &&
  value.not_sent === true && value.reason === "ORIGIN_TURN_STOPPED";

async function deliverLocked(id) {
  const dir = jobDir(id);
  const state = await getState(id);
  if (state.status === "CANCELLED" || await fs.stat(path.join(dir, "cancel-request.json")).then(() => true).catch(() => false)) {
    await atomicJson(path.join(dir, "delivery.json"), { status: "SUPPRESSED_CANCELLED", reason: "Job cancelado; retomada proibida." });
    return { status: "SUPPRESSED_CANCELLED" };
  }
  if (!new Set(["COMPLETED", "FAILED"]).has(state.status)) return { status: "NOT_TERMINAL" };
  const deliveryFile = path.join(dir, "delivery.json");
  const lockFile = path.join(dir, "delivery.lock");
  let lock;
  try { lock = await fs.open(lockFile, "wx"); }
  catch (error) { if (error?.code === "EEXIST") return { status: "LOCKED" }; throw error; }
  try {
    await lock.writeFile(JSON.stringify({ pid: process.pid }));
    await lock.sync();
    const current = await readDelivery(id);
    if (!["PENDING","WAITING_ORIGIN_TURN"].includes(current.status) && !causalDeliveryCandidateC9R(current)) return current;
    const reviewed=await reviewedCallback(id);
    if (reviewed) {
      const suppressed={...current,...reviewed,not_sent:true};
      await atomicJson(deliveryFile,suppressed);
      return suppressed;
    }
    const request = await readJson(path.join(dir, "request.json"));
    let causalRecovery=current.causal_recovery;
    if (causalDeliveryCandidateC9R(current)) {
      // Não confundir uma falha de quota com autorização nova. Conferir o vínculo
      // original ainda vivo e o último turno, sem copiar permissões de outro chat.
      if (current.thread_id !== request.thread_id) return current;
      const turn = latestContinuityTurnU6C(codexHomeU6C(), request.thread_id, request.repoPath);
      const cause=causalSuspensionC9R(turn);
      if (!cause) return current;
      try { await assertCallbackU6C(request,id); } catch { return current; }
      causalRecovery={cause,recovered_at:new Date().toISOString(),previous_reason:current.reason,
        previous_status:current.status,not_sent:current.not_sent,count:(current.causal_recovery?.count??0)+1};
      await atomicJson(deliveryFile, { status:"PENDING", causal_recovery:causalRecovery });
    }
    if (!/^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(request.thread_id ?? "")) {
      await atomicText(path.join(dir, "delivery-error.txt"), "thread_id ausente ou inválido; retomada na UI indisponível.\n");
      await atomicJson(deliveryFile, { status: "BLOCKED_NO_THREAD", reason: "thread_id ausente ou inválido" });
      await notify("RevezorAÍ · Retomada pendente", `Job ${id}: informe a conversa de origem.`, "error");
      return { status: "BLOCKED_NO_THREAD" };
    }
    try { await assertCallbackU6C(request,id); }
    catch(error) {
      if(error.code==="WAITING_ORIGIN_TURN") return current.status==="WAITING_ORIGIN_TURN" ? current : waitForTurn(deliveryFile,current,request);
      if(error.code!=="USER_PAUSED")throw error;
      const paused={status:"PAUSED_USER",causal_recovery:causalRecovery,paused_at:new Date().toISOString(),reason:error.message,thread_id:request.thread_id,not_sent:true};
      await atomicJson(deliveryFile,paused);return paused;
    }
    await atomicJson(deliveryFile, { status: "STARTED", causal_recovery:causalRecovery,started_at: new Date().toISOString(), pid: process.pid, thread_id: request.thread_id });
    try {
      const receipt = await queueInChat(request, id, state);
      await atomicJson(deliveryFile, { status: "QUEUED_TO_CHAT", causal_recovery:causalRecovery,queued_at: new Date().toISOString(), thread_id: request.thread_id, ...receipt });
      await notify("RevezorAÍ · Conclusão enfileirada", `Job ${id}: conclusão na fila do chat de origem.`);
      return { status: "QUEUED_TO_CHAT" };
    } catch (error) {
      if(error.code==="WAITING_ORIGIN_TURN") return waitForTurn(deliveryFile,current,request);
      if(error.code==="USER_PAUSED") {
        const paused={status:"PAUSED_USER",causal_recovery:causalRecovery,paused_at:new Date().toISOString(),reason:error.message,thread_id:request.thread_id,not_sent:true};
        await atomicJson(deliveryFile,paused);return paused;
      }
      await atomicText(path.join(dir, "delivery-error.txt"), String(error?.stack ?? error) + "\n");
      const definitelyNotSent = error?.code === "ENOENT";
      await atomicJson(deliveryFile, {
        status: definitelyNotSent ? "BLOCKED_CLI" : "AMBIGUOUS",
        causal_recovery:causalRecovery,
        failed_at: new Date().toISOString(), thread_id: request.thread_id,
        reason: definitelyNotSent ? "codex.exe ausente; mensagem não enviada" : "envio ao chat pode ter iniciado; sem repetição automática",
      });
      await notify("RevezorAÍ · Falha na retomada", `Job ${id}: verifique o chat antes de repetir.`, "error");
      return { status: "AMBIGUOUS" };
    }
  } finally {
    await lock.close();
    await fs.rm(lockFile, { force: true });
  }
}

// Explicit human authorization only: does not restart inference or replay uncertain sends.
export async function resumeDelivery(id) {
  await withJobControl(id,async()=>{
    const current=await readDelivery(id);
    if(current.status!=="PAUSED_USER" || current.not_sent!==true)throw Error("RESUME_REQUIRES_PROVEN_UNSENT_PAUSED_CALLBACK");
    const request=await readJson(path.join(jobDir(id),"request.json"));
    const continuity=await captureContinuityU6C(request,codexHomeU6C());
    const reason=callbackReasonU6C(continuity,await observeContinuityU6C(),latestContinuityTurnU6C(codexHomeU6C(),request.thread_id,request.repoPath));
    if(reason)throw Error(reason);
    await atomicJson(path.join(jobDir(id),"delivery-authorization.json"),{schema:1,job_id:id,thread_id:request.thread_id,repoPath:request.repoPath,continuity,reason:"EXPLICIT_RESUME"});
    await atomicJson(path.join(jobDir(id),"delivery.json"),{status:"PENDING"});
  });
  return deliver(id);
}

export async function recoverMissingCliDelivery(id) {
  const dir = jobDir(id);
  const state = await getState(id);
  const deliveryFile = path.join(dir, "delivery.json");
  const delivery = await readJson(deliveryFile);
  const request = await readJson(path.join(dir, "request.json"));
  const failure = await fs.readFile(path.join(dir, "delivery-error.txt"), "utf8");
  if (!new Set(["COMPLETED", "FAILED"]).has(state.status) ||
      delivery.status !== "AMBIGUOUS" || delivery.thread_id !== request.thread_id ||
      !/^Error: spawn .*codex\.exe ENOENT\r?\n/.test(failure)) {
    throw new Error("Recuperação recusada: entrega anterior não é comprovadamente ENOENT antes do envio");
  }
  await codexCommand();
  await atomicJson(path.join(dir, "delivery-recovery.json"), {
    recovered_at: new Date().toISOString(), prior_status: delivery.status,
    evidence: "spawn codex.exe ENOENT; processo não iniciou; mensagem não enviada",
  });
  await atomicJson(deliveryFile, { status: "PENDING" });
  return deliver(id);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const action = process.argv[2] === "resume" ? resumeDelivery : process.argv[2] === "recover-missing-cli" ? recoverMissingCliDelivery : deliver;
  const id = action === deliver ? process.argv[2] : process.argv[3];
  action(id).catch(error => { console.error(error); process.exitCode = 1; });
}
