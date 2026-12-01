/** E4J: somente apresentação; contrato/hash/evidência original permanecem intactos. */
type EvidenceE4J={source:string;content:string};

/** Diagnóstico do job a partir dos eventos do runner. Não retém argumentos ou conteúdo dos arquivos. */
export function createFailureTrace() {
  const recent: object[] = [];
  let actions = 0;
  let capacity: object | null = null;
  return {
    observe(event) {
      if (event.phase === 'resource_budget' || event.phase === 'resource_wait') {
        const { cpu_threads, ram_available_bytes, ram_reserve_bytes, gpu_free_mib, gpu_reserve_mib } = event;
        capacity = { phase: event.phase, cpu_threads, ram_available_bytes, ram_reserve_bytes, gpu_free_mib, gpu_reserve_mib };
      }
      if (event.phase !== 'tool_result') return;
      actions++;
      const { step, tool, resource, outcome, duration_ms, failure_class } = event;
      recent.push({ step, tool, resource, outcome, duration_ms, failure_class });
      if (recent.length > 8) recent.shift();
    },
    render(kind, state, elapsedMs) {
      const next = kind === 'NEEDS_SUPERVISOR' ? 'Revisar a decisão ou autorização solicitada.' :
        kind === 'WORKER_INCOMPLETE' ? 'Preservar os efeitos e delimitar a unidade restante.' :
          'Conferir a operação e o erro registrados antes de corrigir o ambiente.';
      return 'DIAGNÓSTICO DA EXECUÇÃO\n' + JSON.stringify({
        phase: state.phase, step: state.step, elapsed_ms: elapsedMs, actions_with_result: actions,
        omitted_actions: actions - recent.length, recent_actions: recent, last_capacity: capacity,
        next, evidence: 'worker.log',
      });
    },
  };
}

function compactSyntaxE4J(text:string):string {
  let out='',quoted=false,escaped=false;
  for(const char of text){
    if(quoted){
      out+=char;
      if(escaped)escaped=false;
      else if(char==='\\')escaped=true;
      else if(char==='"')quoted=false;
    } else if(char==='"'){quoted=true;out+=char;}
    else if(char!==' '&&char!=='\t'&&char!=='\r'&&char!=='\n')out+=char;
  }
  return out;
}

export function renderProvidedEvidenceE4J(evidence:EvidenceE4J):string {
  // Preservar integralmente o caminho anterior quando não há prova de equivalência.
  const legacy=JSON.stringify(evidence);
  try {
    const value=JSON.parse(evidence.content);
    if(value!==null&&typeof value==='object'&&compactSyntaxE4J(evidence.content)===JSON.stringify(value))
      return JSON.stringify({source:evidence.source,content:value});
  } catch { /* Texto/JSON inválido continua dado literal no envelope anterior. */ }
  return legacy;
}
