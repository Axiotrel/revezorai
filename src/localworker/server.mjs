// Endpoint MCP canônico. Artefato server.mjs gerado por sync-src; S6D limita
// a falha recuperável da UI à projeção dos links, preservando estado/erros do job.
import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { promises as fs } from "node:fs";
import { randomUUID } from "node:crypto";
import { spawn, execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { createJob, DispatchRecoveryRequired, getState, jobDir, readJson, setState, atomicJson } from "./job-store.mjs";
import { handoffNotice, handoffSchema, optionalJson } from "./handoff.mjs";
import { assertTargetThread } from "./thread-check.mjs";
import { ensureMonitor, monitorUrl, monitorIndexUrl, monitorSnapshot, inventorySnapshot } from "./monitor.mjs";
import { checkDisk } from "./disk-health.mjs";
import { reconcileJob } from "./watchdog.mjs";
import { cancelJob, deleteJob, withJobControl } from "./job-control.mjs";
import { authorizeMaintenanceS4W, MaintenancePolicyError, validatedEditError } from "./delegation-policy.mjs";
import { captureContinuityU6C } from "./continuity.mjs";
import { enqueue, promoteNext } from "./serial-queue.mjs";
import { issueReviewReceiptQ8S, recordReviewQ8S } from './supervisor-review.mjs';
import { prepareResponseContractR8V, ResponseContractErrorR8V } from './response-contract.mjs';

const root = path.dirname(fileURLToPath(import.meta.url));
const config = JSON.parse(await fs.readFile(path.join(root, "config.json"), "utf8"));
const reply = value => ({ content: [{ type: "text", text: JSON.stringify(value) }] });
class RequestRejected extends Error {}
const errorReply = error => ({ isError: true, content: [{ type: "text", text: `${error instanceof RequestRejected || error instanceof DispatchRecoveryRequired ? "WORKER_REQUEST_REJECTED" : "WORKER_INFRA_ERROR"}: ${String(error?.message ?? error)}` }] });
const execFileAsync = promisify(execFile);

async function gitRoot(repo) {
  try {
    const { stdout } = await execFileAsync("git", ["-C", repo, "rev-parse", "--show-toplevel"], { windowsHide: true, timeout: 5000 });
    return await fs.realpath(stdout.trim());
  } catch { return repo; }
}

function createServer() {
const server = new McpServer({ name: "local-codex-worker", title: "RevezorAÍ", version: "3.0.0" });
server.registerTool("local_analyze", {
  description: "Atribui trabalho ao Worker local. Use queue.id UUID emitido por local_monitor(prepare_queue_id=true) ou randomUUID(). QUEUED persiste sem sondagem. Comandos exigem programa absoluto e timeout_ms de 1000 a 300000. provided_evidence é exclusivo de read-only. Critérios do verificador exigem finish_after_validation. Clientes legados recebem RUNNING no despacho imediato ou WORKER_BUSY sem nova atribuição. Consulte o ID da conversa Codex que faz ESTA chamada (não reutilize ID citado no prompt ou de outro chat) e informe-o em thread_id: a conclusão retomará esse chat na UI. O ID é validado contra o estado local do Codex antes de iniciar. read-only é o padrão; modo write exige autorização na tarefa. Em implementação solicitada, use expect_changes=true e, para arquivos conhecidos, required_change_paths.",
  inputSchema: z.object({
    repoPath: z.string().min(1).describe("Raiz absoluta da conversa atual. O despacho MCP dispensa cadastro do consumidor, hook SessionStart e descritor 3."),
    task: z.string().min(1).describe("Uma decisão ou entrega verificável, fontes locais, limites e aceite. Dimensione também o conteúdo recuperável. Para falhas recorrentes, consulte local_monitor com memory_mode do próximo pedido."),
    queue: z.object({id:z.string().uuid("Use um UUID gerado por randomUUID() ou por local_monitor com prepare_queue_id=true. Reuse a chave somente com o mesmo pedido.").describe("UUID gerado localmente, estável nos retries deste pedido."),after:z.array(z.string().uuid()).max(32).optional(),replaces:z.array(z.string().uuid()).max(32).optional(),
      independence:z.string().trim().min(12).max(1200).optional()}).strict().optional()
      .describe("Atribuição serial durável. Reutilize o UUID em retry. Na mesma raiz, justifique independência de unidades pendentes. after declara aceite de predecessores já revisados. replaces consolida pendências próprias após cancelamento confirmado."),
    recovery: z.object({previous_job_id:z.string().uuid(), change:z.string().trim().min(12).max(1200)}).strict().optional()
      .describe("Após estagnação reiterada: job anterior e trecho literal da tarefa que documenta a mudança técnica com evidência. A escrita corretiva exige um alvo e validação obrigatória."),
    handoff: handoffSchema.optional().describe("Obrigatório para suspender o Supervisor. previous=null apenas no primeiro despacho. Informe ação/resultado/estado/saldo anteriores, objetivo global/imediato, ação delegada e todas as pendências da unidade e globais. Use handoff.final_message na mensagem final."),
    mode: z.enum(["read-only", "write"]).default("read-only"),
    finish_after_validation:z.boolean().optional().describe("Edição única: o runtime entrega as leituras obrigatórias, o modelo edita o alvo e o runtime executa um verificador read-only obrigatório e retorna recibo. Exige commit_policy=supervisor. Em criação ou edição localizada com leitura completa e teste independente, usando node --test local e repeatable=true, uma falha de asserção admite uma correção localizada e nova validação."),
    expect_changes: z.boolean().optional().describe("Em implementação/edição obrigatória, exige mutação bem-sucedida e mudança líquida antes de COMPLETED; padrão true em mode=write"),
    required_change_paths: z.array(z.string().min(1)).max(32).default([]).describe("Arquivos relativos que devem apresentar alteração líquida neste job; use quando a unidade tem alvos conhecidos"),
    required_read_paths: z.array(z.string().min(1)).max(32).default([]).describe("Arquivos cujo conteúdo deve ser lido antes da conclusão; Git não substitui essa prova"),
    provided_evidence: z.object({ source: z.string().trim().min(1).max(1024), content: z.string().trim().min(1).max(12000) }).optional().describe("Evidência verificada fornecida pelo supervisor, com origem rastreável; somente análise read-only, não dispensa requisitos explícitos"),
    response_contract:z.object({version:z.literal(1),max_words:z.number().int().min(1).max(2000).optional(),
      json_schema:z.record(z.string(),z.unknown()).optional(),citations:z.array(z.object({output_pointer:z.string().max(256),source_pointer:z.string().max(256)}).strict()).max(16).optional()}).strict().optional()
      .describe('R8V opcional: limite formal por whitespace, JSON Schema limitado e vínculos de citação. JSON somente para provided_evidence read-only sem comandos/inspeções adicionais; não valida verdade semântica.'),
    required_command_ids: z.array(z.string().min(1)).max(32).default([]).describe("IDs autorizados cuja execução com código zero é requisito de conclusão"),
    command_sequence: z.array(z.string().min(1)).max(32).default([]).describe("Sequência determinística explícita: executa cada ID uma vez, sem inferência; falha interrompe sem retry de mutação"),
    commit_policy: z.enum(["worker", "supervisor"]).default("worker").describe("Responsável pelo commit da unidade: supervisor somente quando ele assumirá o commit imediato após revisar"),
    maintenance_supervision: z.object({
      version: z.literal(1), criticality: z.number().min(0).max(10), regime: z.enum(['junior','intern','exclusive']),
      uncertainty_resolved: z.boolean(), rationale: z.string().min(12).max(2000), evidence: z.string().min(12).max(2000),
      scope_paths: z.array(z.string().min(1)).min(1).max(32), scope_sha256: z.string().regex(/^[a-f0-9]{64}$/),
      approved_action: z.object({tool:z.enum(['write_file','edit_file','move_file','delete_file','run_authorized_command']),args:z.record(z.string(),z.unknown())}).strict().optional(),
    }).strict().optional().describe('Somente manutenção própria: avaliação EXCLUSIVA do supervisor; C>7/exclusivo não cria job. Estagiário exige aprovação exata e checkpoint. Hash pelo delegation-policy.mjs instalado.'),
    thread_id: z.string().regex(/^[0-9a-f]{8}-[0-9a-f-]{27}$/i).describe("ID da conversa Codex atual, não de outro chat nem do projeto"),
    authorized_commands: z.array(z.object({
      id: z.string().regex(/^[a-z0-9][a-z0-9_-]{0,63}$/i),
      description: z.string().min(1).max(240),
      required_text: z.array(z.string().min(1).max(512)).min(1).max(32).optional().describe("Literais públicos obrigatórios no conteúdo final do alvo único. Entregues à inferência e conferidos antes da gravação. Máximo total 4096 caracteres."),
      acceptance_arg: z.number().int().min(0).max(39).optional().describe("Índice em args do único argumento público que explica o teste. É apresentado como dado ao modelo local. Nunca selecione credenciais."),
      program: z.string().min(1).refine(value => path.isAbsolute(value) && !/[\r\n]/.test(value), "program deve ser caminho absoluto de executável"),
      args: z.array(z.string()).max(40),
      mode: z.enum(["read-only", "write"]).default("write").describe("Efeitos autorizados deste comando; leitura exige garantia do supervisor sobre executável/script exato"),
      network: z.boolean().default(false).describe("Rede explicitamente autorizada para os destinos/efeitos deste comando exato; não concede rede livre"),
      repeatable: z.boolean().default(false).describe("Permite repetir validação após mudança do alvo, inclusive uma correção localizada após erro de asserção em node --test. Para mutações mantenha false."),
      timeout_ms: z.number().int().min(1000).max(300000).optional(),
    })).max(32).default([]).describe("Comandos exatos pré-aprovados; em read-only somente comandos explicitamente de leitura, sem shell livre"),
  }),
}, async ({ repoPath, task, queue, mode, expect_changes, required_change_paths, thread_id, authorized_commands, required_read_paths, required_command_ids, command_sequence, commit_policy, provided_evidence, response_contract, maintenance_supervision, handoff, recovery, finish_after_validation }) => {
  try {
    if (expect_changes && mode !== "write") throw new RequestRejected("expect_changes exige mode=write");
    if (provided_evidence && mode !== "read-only") throw new RequestRejected("provided_evidence exige read-only; não comprova execução ou alteração");
    if (required_change_paths.length && (mode !== "write" || expect_changes === false)) throw new RequestRejected("required_change_paths exige mode=write e expect_changes");
    if (mode !== "write" && authorized_commands.some(c => c.mode !== "read-only")) throw new RequestRejected("Job read-only exige comandos explicitamente read-only");
    if (new Set(authorized_commands.map(command => command.id)).size !== authorized_commands.length) throw new RequestRejected("IDs de comandos autorizados duplicados");
    for (const values of [required_read_paths, required_command_ids, command_sequence]) if(new Set(values).size !== values.length) throw new RequestRejected("Contrato contém duplicações");
    if ([...required_command_ids, ...command_sequence].some(id => !authorized_commands.some(c => c.id === id))) throw new RequestRejected("Contrato referencia comando não autorizado");
    if (command_sequence.length && required_read_paths.length) throw new RequestRejected("Sequência determinística não lê arquivos pelo modelo; use os comandos autorizados para validação");
    if (!path.isAbsolute(repoPath)) throw new RequestRejected("repoPath deve ser absoluto");
    const repo = await fs.realpath(repoPath).catch(error => { if (error?.code === "ENOENT") throw new RequestRejected("repoPath não existe"); throw error; });
    if (!(await fs.stat(repo)).isDirectory()) throw new RequestRejected("repoPath não é diretório");
    for (const relative of [...required_change_paths, ...required_read_paths]) {
      const resolved = path.resolve(repo, relative);
      const inside = path.relative(repo, resolved);
      if (path.isAbsolute(relative) || !inside || inside === ".." || inside.startsWith(`..${path.sep}`) || path.isAbsolute(inside)) {
        throw new RequestRejected(`required_change_paths fora do repositório: ${relative}`);
      }
    }
    const intent = {repoPath:repo,task,mode,expect_changes:expect_changes ?? (mode==='write'),required_change_paths,thread_id,
      authorized_commands,required_read_paths,required_command_ids,command_sequence,commit_policy,provided_evidence,response_contract,maintenance_supervision,finish_after_validation};
    const invalidEdit = validatedEditError(intent, true);
    if (invalidEdit) throw new RequestRejected(invalidEdit);
    try{prepareResponseContractR8V(response_contract,intent);}catch(error){if(error instanceof ResponseContractErrorR8V)throw new RequestRejected(error.message);throw error;}
    try { await authorizeMaintenanceS4W(intent,config); }
    catch(error) { if(error instanceof MaintenancePolicyError) throw new RequestRejected(error.message); throw error; }
    try { assertTargetThread(thread_id, repo); }
    catch (error) {
      if (/^thread_id /.test(String(error?.message ?? ""))) throw new RequestRejected(error.message);
      throw error;
    }
    const monitor = await ensureMonitor();
    const codexHome = process.env.LOCAL_CODEX_HOME ?? process.env.CODEX_HOME ?? path.join(os.homedir(),".codex");
    const continuity = codexHome ? await captureContinuityU6C(intent,codexHome) :
      {schema:1,bootId:null,desktopInstance:null,reason:"CODEX_HOME_UNVERIFIABLE"};
    if (handoff && !continuity.originTurnId) throw new RequestRejected("Repasse com suspensão exige vínculo com o turno atual.");
    if (queue && !continuity.originTurnId) throw new RequestRejected("Atribuição à fila exige identificação do turno de origem.");
    const request = { ...intent, handoff, recovery, git_root: await gitRoot(repo), continuity };
    if (queue) {
      const admitted = await enqueue({...request,queue});
      // Retorno durável mesmo se a promoção for interrompida. O watchdog reconcilia.
      if (!admitted.reused) await promoteNext().catch(error=>console.error("Fila: "+error.message));
      return reply({...admitted,...(response_contract?{response_contract_version:1}:{}),monitor_url:monitorUrl(monitor,admitted.job_id),monitor_index_url:monitorIndexUrl(monitor),
        handoff:handoffNotice(handoff,admitted.job_id,monitor,admitted.status,'QUEUED')});
    }
    const created = await createJob(request);
    if (created.busy) return reply({ status: "WORKER_BUSY", job_id: created.job_id, monitor_url: monitorUrl(monitor, created.job_id), monitor_index_url: monitorIndexUrl(monitor) });
    const runnerDiagnostic = await fs.open(path.join(jobDir(created.job_id), "runner-stderr.log"), "a");
    const child = spawn(process.execPath, [path.join(root, "worker-runner.mjs"), created.job_id], {
      detached: true, stdio: ["ignore", "ignore", runnerDiagnostic.fd], windowsHide: true, cwd: root,
      env: { ...process.env, LOCAL_WORKER_ROOT: root },
    });
    try {
      await new Promise      ((resolve, reject) => {
        child.once("error", reject);
        child.once("spawn", resolve);
      });
    } catch (error) {
      const state = await getState(created.job_id);
      await fs.writeFile(path.join(jobDir(created.job_id), "error.txt"), `WORKER_INFRA_ERROR: spawn: ${error}\n`);
      await setState(created.job_id, { ...state, status: "FAILED", error_kind: "WORKER_INFRA_ERROR", error: String(error) });
      return reply({ job_id: created.job_id, status: "FAILED", error_kind: "WORKER_INFRA_ERROR", handoff: {status:"NOT_DISPATCHED"} });
    } finally { await runnerDiagnostic.close(); }
    child.unref();
    // O índice do chat é reservado antes da criação; só esta evidência confirma o despacho.
    try { await atomicJson(path.join(jobDir(created.job_id),"dispatch.json"), {job_id:created.job_id,status:"RUNNING"}); }
    catch { return reply({job_id:created.job_id,status:"RUNNING",monitor_url:monitorUrl(monitor,created.job_id),monitor_index_url:monitorIndexUrl(monitor),
      handoff:{status:"UNAVAILABLE",instruction:"Processo iniciado. Falha ao persistir o recibo de despacho. Preserve o job e não suspenda com repasse."}}); }
    return reply({ job_id: created.job_id, status: "RUNNING", ...(response_contract?{response_contract_version:1}:{}), monitor_url: monitorUrl(monitor, created.job_id), monitor_index_url: monitorIndexUrl(monitor),
      handoff: handoffNotice(handoff, created.job_id, monitor) });
  } catch (error) { return errorReply(error); }
});

server.registerTool("local_status", {
  description: "Lê estado persistido sem inferência. Não use para aguardar, fazer polling nem permitir retomada. Após reconciliar, aguarde o evento de conclusão. Para completar um aviso de suspensão ausente, o Supervisor originário pode anexar handoff e thread_id no mesmo turno, sem reiniciar o job.",
  inputSchema: z.object({ job_id: z.string(), thread_id: z.string().uuid().optional(), handoff: handoffSchema.optional() }),
}, async ({ job_id, thread_id, handoff }) => {
  try {
    await reconcileJob(job_id,undefined,{dispatch:false});
    const snapshot = await monitorSnapshot(job_id);
    const dir = jobDir(job_id);
    const request = await optionalJson(path.join(dir, "request.json"));
    const checkpoint = path.join(dir, "handoff.json");
    let context = request?.handoff ?? await optionalJson(checkpoint);
    if (handoff) {
      if (process.env.LOCAL_WORKER_JOB_ID || !thread_id || thread_id !== request?.thread_id) throw new RequestRejected("Repasse exige o Supervisor do pedido original.");
      assertTargetThread(thread_id, request.repoPath);
      const home = process.env.LOCAL_CODEX_HOME ?? process.env.CODEX_HOME ?? path.join(os.homedir(), ".codex");
      const lease = await captureContinuityU6C(request, home);
      if (!lease.originTurnId || lease.originTurnId !== request.continuity?.originTurnId) throw new RequestRejected("Turno do repasse divergente.");
      await withJobControl(job_id, async () => {
        context = request.handoff ?? await optionalJson(checkpoint);
        if (context && JSON.stringify(context) !== JSON.stringify(handoff)) throw new RequestRejected("Contexto já registrado para este despacho.");
        if (!context) await atomicJson(checkpoint, handoff);
        context = handoff;
      });
    }
    let monitorFieldsS6D;
    try {
      const monitor = await ensureMonitor();
      monitorFieldsS6D = {monitor_status:'AVAILABLE',monitor_url:monitorUrl(monitor,job_id),monitor_index_url:monitorIndexUrl(monitor),
        ...(context && snapshot.state.status !== 'CANCELLED' &&
          (await optionalJson(path.join(dir,'dispatch.json')))?.job_id === job_id
          ? {handoff:handoffNotice(context, job_id, monitor, snapshot.state.status,request?.queue?'QUEUED':'RUNNING')} : {})};
    } catch (error) {
      // A UI é recuperável; sua indisponibilidade não invalida o snapshot do job.
      // Não retornar erro bruto: pode conter paths ou capabilities locais.
      const codeS6D = ['EACCES','EPERM','EADDRINUSE','ENOENT'].includes(error?.code) ? error.code :
        /não (iniciou|concluiu) em \d+ segundos/.test(String(error?.message ?? '')) ? 'START_TIMEOUT' : 'UNAVAILABLE';
      monitorFieldsS6D = {monitor_status:'UNAVAILABLE',monitor_url:null,monitor_index_url:null,
        monitor_error:{code:codeS6D,message:'Painel indisponível; estado do job preservado. Consulte local_monitor para tentar recuperar a interface.'}};
    }
    return reply({ ...snapshot.state, delivery: snapshot.delivery.status, activity: snapshot.activity, progress: snapshot.progress, ...monitorFieldsS6D });
  } catch (error) { return errorReply(error); }
});

server.registerTool("local_monitor", {
  description: "Obtém o painel local. Com memory_mode, retorna também alertas operacionais compactos do tipo de unidade, sem inferência.",
  inputSchema: z.object({memory_mode:z.enum(['read-only','write']).optional(),
    prepare_queue_id:z.boolean().optional().describe("Gera uma chave para um novo pedido. Guarde-a para retries idênticos. Não cria job nem reserva a fila.")}),
}, async ({memory_mode,prepare_queue_id}) => {
  try {
    const monitor = await ensureMonitor();
    const inventory = await inventorySnapshot({ limit: 1 });
    const queueUrl = new URL(monitorIndexUrl(monitor));
    queueUrl.pathname='/queue';
    const memory = memory_mode ? {operational_memory:await (await import('./operational-memory.mjs')).memorySummary(root,memory_mode)} : {};
    return reply({ monitor_index_url: monitorIndexUrl(monitor), queue_url:queueUrl.href,jobs_retained: inventory.all_total,...memory,
      ...(prepare_queue_id ? {queue_id:randomUUID(),queue_guidance:"Guarde a chave para retries do mesmo pedido. Outra unidade recebe nova chave."} : {}) });
  } catch (error) { return errorReply(error); }
});

server.registerTool("local_result", {
  description: "Obtém resultado final somente de job terminal, sem polling.",
  inputSchema: z.object({ job_id: z.string() }),
}, async ({ job_id }) => {
  try {
    await reconcileJob(job_id,undefined,{dispatch:false});
    const state = await getState(job_id);
    if (["QUEUED", "RUNNING"].includes(state.status)) return reply({ job_id, status: state.status });
    const dir = jobDir(job_id);
    const delivery = await readJson(path.join(dir, "delivery.json"));
    const resultFile = state.status === "COMPLETED" ? "result.md" : "error.txt";
    const result = await fs.readFile(path.join(dir, resultFile), "utf8").catch(() => "");
    const final = await fs.readFile(path.join(dir, "supervisor-final.md"), "utf8").catch(() => "");
    let reviewReturn={result,supervisor_final:final};
    if(['COMPLETED','FAILED'].includes(state.status)){
      try{reviewReturn=await issueReviewReceiptQ8S(job_id);}
      catch(error){reviewReturn.review={status:'UNAVAILABLE',error:String(error?.message??error).slice(0,240)};}
    }
    return reply({ job_id, status: state.status, error_kind: state.error_kind ?? null, delivery: delivery.status, ...reviewReturn });
  } catch (error) { return errorReply(error); }
});

server.registerTool('local_review', {
  description:'Supervisor: registra nota0–10 somente após receber e examinar retorno terminal. Não infere qualidade pelo status; exige recibo local_result e confirmação de revisão. reason admite até 360 caracteres.',
  inputSchema:z.object({job_id:z.string(),receipt_id:z.string().regex(/^[a-f0-9]{64}$/).optional(),receipt_token:z.string().regex(/^[a-f0-9]{64}$/).optional(),
    legacy_received:z.object({source:z.string().trim().min(12).max(512),status:z.enum(['COMPLETED','FAILED']),error_kind:z.string().max(120).nullable(),result_sha256:z.string().regex(/^[a-f0-9]{64}$/),supervisor_final_sha256:z.string().regex(/^[a-f0-9]{64}$/)}).strict().optional(),
    expected_revision:z.number().int().min(0).max(32),review_complete:z.literal(true),
    reviewer_thread_id:z.string().uuid(),reviewer_repo_path:z.string().min(1),score:z.number().int().min(0).max(10),reason:z.string().trim().max(360).optional()}).strict(),
},async ({reviewer_repo_path,...input})=>{
  try{
    if(process.env.LOCAL_WORKER_JOB_ID)throw new RequestRejected('Q8S: ferramenta exclusiva do supervisor');
    if(!path.isAbsolute(reviewer_repo_path))throw new RequestRejected('Q8S: diretório do supervisor deve ser absoluto');
    assertTargetThread(input.reviewer_thread_id,reviewer_repo_path);
    return reply(await recordReviewQ8S(input));
  }catch(error){return errorReply(error);}
});

server.registerTool("local_cancel", {
  description: "Para pendência própria, informe pending_owner com o UUID da conversa de origem. Interrompe apenas o runner deste job, confirma seu encerramento e suprime a retomada deste job.",
  inputSchema: z.object({ job_id: z.string(), pending_owner:z.string().uuid().optional() }),
}, async ({ job_id, pending_owner }) => {
  try {
    const request = await readJson(path.join(jobDir(job_id),'request.json'));
    if (request.queue && !pending_owner) throw new RequestRejected('Para cancelar pendência da fila, informe pending_owner. STOP do desenvolvedor continua disponível no monitor.');
    if (pending_owner) assertTargetThread(pending_owner,request.repoPath);
    return reply(await cancelJob(job_id,pending_owner));
  } catch (error) { return errorReply(error); }
});

server.registerTool("local_delete", {
  description: "Exclui integralmente os artefatos exclusivos de um job terminal; recusa job ativo e limpeza parcial insegura.",
  inputSchema: z.object({ job_id: z.string() }),
}, async ({ job_id }) => {
  try { return reply(await deleteJob(job_id)); }
  catch (error) { return errorReply(error); }
});

return server;
}
void serveStdio(createServer);
// Não condicionar o handshake nem a admissão de jobs ao diagnóstico de disco.
void checkDisk();
