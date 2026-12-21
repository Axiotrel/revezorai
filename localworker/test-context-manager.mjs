import assert from "node:assert/strict";
import { promises as fs } from "node:fs";
import os from "node:os";
import path from "node:path";
import vm from "node:vm";
import { ContextManagerC7M, estimateContextTokensC7M } from "./context-manager.mjs";
import { PAGE_M7Q } from "./monitor-page.mjs";

const directory = await fs.mkdtemp(path.join(os.tmpdir(), "localworker-context-"));
try {
  const original = [
    { role: "system", content: "NORMA ABSOLUTA: preservar dados e autorizações. " .repeat(40) },
    { role: "user", content: "Objetivo original e contratos obrigatórios." },
    { role: "assistant", content: "Decisão consolidada: editar somente o módulo autorizado." },
    { role: "tool", tool_name: "read_file", content: "EVIDÊNCIA A ".repeat(2600) },
    { role: "assistant", content: "Decisão: preservar comportamento anterior." },
    { role: "tool", tool_name: "read_file", content: "EVIDÊNCIA B ".repeat(2600) },
    ...Array.from({ length: 8 }, (_, i) => ({ role: i % 2 ? "tool" : "assistant", content: `Recente ${i}` })),
  ];
  const messages = structuredClone(original);
  const manager = new ContextManagerC7M(directory, 32768);
  const events = [];
  const before = estimateContextTokensC7M(messages);
  const changed = await manager.prepare(messages, [], { ram: { ramAvailable: 5 * 1024 ** 3, ramReserve: 4.5 * 1024 ** 3 },
    gpu: { freeMiB: 1024, reserveMiB: 512 }, sampleRam: () => 5 * 1024 ** 3 }, event => events.push(event));
  assert.equal(changed, true);
  assert.equal(messages[0].content, original[0].content);
  assert.equal(messages[1].content, original[1].content);
  assert.ok(estimateContextTokensC7M(messages) < before);
  assert.equal(manager.count, 1);
  assert.ok(events.some(event => event.phase === "context_compacted" && event.context_before_tokens > event.context_after_tokens));
  await manager.observed(1600, { ram: 5.2 * 1024 ** 3, gpu: { freeMiB: 1200 } }, event => events.push(event));
  assert.ok(events.some(event => event.phase === "context_effect_observed" && event.prompt_tokens_observed === 1600));
  const recalled = JSON.parse(await manager.recall("c0001", 0));
  assert.equal(JSON.parse(recalled.content).content, original[2].content);
  await assert.rejects(manager.recall("c0001", 99), /inexistente/);
  const archive = path.join(directory, "context", "c0001.json");
  const saved = JSON.parse(await fs.readFile(archive, "utf8"));
  assert.deepEqual(saved.entries, original.slice(2, 6));
  const stable = JSON.stringify(messages);
  await manager.prepare(messages, [], { ram: { ramAvailable: 9 * 1024 ** 3, ramReserve: 4 * 1024 ** 3 } });
  assert.equal(JSON.stringify(messages), stable);
  const repeat = manager.repeatedRead("read_file",original[3].content,messages,true);
  assert.match(repeat,/"checkpoint_id":"c0001","entry_index":1/);
  const recovered = JSON.parse(await manager.recall("c0001",1));
  assert.ok(recovered.total_chars >= original[3].content.length);
  const repeatedArchive={role:"tool",tool_name:"context_recall",content:JSON.stringify(recovered)};
  assert.match(manager.repeatedRead("context_recall",repeatedArchive.content,[repeatedArchive],true),/evidência ainda ativa/);
  assert.equal(manager.repeatedRead("context_recall",repeatedArchive.content+"!",[repeatedArchive],true),null);
  assert.equal(manager.repeatedRead("read_file",original[3].content,messages,false),null);
  assert.equal(manager.repeatedRead("read_file",original[3].content+"!",messages,true),null);
  assert.equal(manager.repeatedRead("search_text",original[3].content,messages,true),null);
  assert.equal(manager.repeatedRead("read_file","ok",[{role:"tool",tool_name:"read_file",content:"ok"}],true),null);
  await fs.writeFile(archive, "corrompido");
  await assert.rejects(manager.recall("c0001", 0), /corrompido/);

  const unavailable = new ContextManagerC7M(null, 32768);
  const full = structuredClone(original);
  assert.equal(await unavailable.prepare(full, [], { ram: { ramAvailable: 4.1 * 1024 ** 3, ramReserve: 4 * 1024 ** 3 } }), false);
  assert.deepEqual(full, original);
  const blocked = path.join(directory, "blocked-file");
  await fs.writeFile(blocked, "impede criar subdiretório");
  const failed = new ContextManagerC7M(blocked, 32768);
  const failedMessages = structuredClone(original);
  const failureEvents = [];
  await failed.prepare(failedMessages, [], { ram: { ramAvailable: 5 * 1024 ** 3, ramReserve: 4.5 * 1024 ** 3 } }, event => failureEvents.push(event));
  assert.deepEqual(failedMessages, original);
  assert.equal(failed.count, 0);
  assert.ok(failureEvents.some(event => event.phase === "context_compaction_failed"));
  assert.ok(!failureEvents.some(event => event.phase === "context_compacted"));
  assert.equal(new ContextManagerC7M(null, 4096).minimumTokens, 4096);
  // Regressão: base fixa acima de 56% e retorno recente volumoso não podem impedir toda redução.
  const adaptive = new ContextManagerC7M(path.join(directory, "adaptive"), 32768);
  const dense = [{ role: "system", content: "norma ".repeat(6500) }, { role: "user", content: "objetivo" },
    { role: "assistant", content: "Decisão necessária à continuidade.", tool_calls: [{ function: { name: "read_file", arguments: { path: "source.py" } } }] },
    { role: "tool", tool_name: "read_file", content: "source.py\n" + "evidence ".repeat(4000) }];
  const pendingDense = JSON.stringify(dense);
  assert.equal(await adaptive.prepare(dense, [], {}), false);
  assert.equal(JSON.stringify(dense), pendingDense, "evidência recém-lida deve chegar ao modelo");
  const batch = structuredClone(dense);
  batch.push({role:"tool",tool_name:"read_file",content:"dep.js\n" + "export ".repeat(1000)},
    {role:"user",content:"ADAPTACAO OPERACIONAL: reutilize as duas leituras."});
  const unseen = structuredClone(batch);
  assert.equal(await adaptive.prepare(batch, [], {forceCompaction:true}), false);
  assert.deepEqual(batch, unseen, "uma orientação posterior não confirma o recebimento das duas leituras");
  dense.push({ role: "assistant", content: "Evidência examinada; decisão mantida." });
  assert.equal(await adaptive.prepare(dense, [], {}), true);
  assert.match(dense[2].content, /Decisão necessária/);
  assert.ok(estimateContextTokensC7M(dense) > 32768 * .56);
  assert.equal(adaptive.count, 1);
  for (let i = 0; i < 5; i++) {
    dense.push({ role: "assistant", content: `Decisão ${i}` }, { role: "tool", content: "nova evidência ".repeat(2500) }, {role:"assistant",content:"Evidência examinada."});
    assert.equal(await adaptive.prepare(dense, [], { forceCompaction: true }), true);
  }
  assert.equal(adaptive.count, 6);
  const editor = new ContextManagerC7M(path.join(directory,"edit-evidence"),32768);
  editor.preserveReadEvidence=true;
  const sourceLines='source.js [linhas 1-2/2]\n     1 | export const total = value + 2;\n     2 |';
  const editMessages=[{role:'system',content:'norma'},{role:'user',content:'editar'},
    {role:'tool',tool_name:'read_file',content:sourceLines},{role:'assistant',content:'recebido'},
    {role:'tool',tool_name:'search_text',content:'temporário '.repeat(6000)},{role:'assistant',content:'editar o trecho'}];
  assert.equal(await editor.prepare(editMessages,[],{forceCompaction:true}),true);
  assert.ok(editMessages.some(m=>m.content.includes(sourceLines)));
  assert.match(dense[2].content, /Decisão necessária/);
  assert.match(dense[2].content, /Decisão 0/);
  assert.equal(await adaptive.prepare(dense, [], { forceCompaction: true }), false);
  const rejected = new ContextManagerC7M(path.join(directory,"rejected-draft"),32768);
  const publicDraft = "rascunho público sem aceite ".repeat(8000);
  const draft = rejected.rejectedDraft({role:"assistant",content:publicDraft,thinking:"PRIVATE_SENTINEL"});
  const draftMessages=[{role:"system",content:"NORMA INTEGRAL"},{role:"user",content:"OBJETIVO ORIGINAL"},
    {role:"assistant",content:"DECISÃO CONSOLIDADA"},draft,{role:"user",content:"OBRIGAÇÃO PENDENTE: ler arquivo requerido"}];
  const draftEvents=[];
  assert.equal(await rejected.prepare(draftMessages,[],{forceCompaction:true},async event=>draftEvents.push(event)),true);
  assert.equal(draftMessages[0].content,"NORMA INTEGRAL");
  assert.equal(draftMessages[1].content,"OBJETIVO ORIGINAL");
  assert.match(draftMessages[2].content,/DECISÃO CONSOLIDADA/);
  assert.match(draftMessages[2].content,/OBRIGAÇÃO PENDENTE/);
  assert.match(draftMessages[2].content,/RASCUNHO DE CONCLUSÃO RECUSADA/);
  assert.equal(draftEvents.find(e=>e.phase==="context_compacted").rejected_drafts_archived,1);
  const draftCheckpoint=JSON.parse(await fs.readFile(path.join(directory,"rejected-draft/context/c0001.json"),"utf8"));
  const draftIndex=draftCheckpoint.entries.findIndex(e=>e.content===publicDraft);
  assert.ok(draftCheckpoint.rejected_draft_entries.includes(draftIndex));
  assert.ok(!JSON.stringify(draftCheckpoint).includes("PRIVATE_SENTINEL"));
  let restored="",offset=0;
  do {const page=JSON.parse(await rejected.recall("c0001",draftIndex,offset));assert.equal(page.rejected_draft,true);restored+=page.content;offset=page.next_offset;}while(offset!==null);
  assert.equal(JSON.parse(restored).content,publicDraft);
  assert.match(PAGE_M7Q, /context_compactions/);
  assert.match(PAGE_M7Q, /function contextDiagnostic/);
  for (const script of PAGE_M7Q.split("<script>").slice(1)) new vm.Script(script.split("</script>")[0]);
  console.log(JSON.stringify({ context: "ok", saved_entries: saved.entries.length, before, after: estimateContextTokensC7M(messages) }));
} finally {
  await fs.rm(directory, { recursive: true, force: true });
}
