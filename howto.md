# RevezorAÍ no Codex Desktop (Windows 11 2025H2+)

**Reveza aí.** O identificador técnico do produto é `revezorai`. Nos comandos deste guia, `localworker` identifica o servidor MCP já registrado.

Para provisionar a governança offline em um perfil novo, passe `-GovernanceSource <diretório execution-role da revisão fixada>` a `install.ps1`. O instalador valida todos os recursos pelo lock antes de ativá-los. Em perfil já provisionado, verifica e reutiliza a distribuição instalada. Uma atualização a partir do pacote avulso preserva a identidade de manutenção registrada. Na primeira instalação avulsa, o marcador pertence ao diretório do pacote.

## Atribuição e acompanhamento

Para atribuições concorrentes, consulte a [operação da fila entre conversas](localworker/howto-operacao.md#fila-entre-conversas). O painel de jobs possui uma página exclusiva de fila e o MCP retorna seu endereço em `local_monitor.queue_url`.

## Compactação do supervisor após delegar

As instruções de compactação e suas exceções estão em `supervisor.md` da distribuição oficial carregada na execução designada (seção 5).

**Como ler o resultado:** um job Worker `COMPLETED` terminou sua execução técnica; uma sequência de comandos pode terminar sem usar modelo. Confira evidências e atendimento do pedido. Já a retomada SR-001 só fica `COMPLETED` após recebimento e resposta real confirmados.

**Compactar antes de continuar (S2Q): ainda impedido no cliente verificado.** A sequência desejada é `/compactar` nativo e, cerca de1s depois, o prompt completo, na fila do mesmo chat. A ferramenta de mensagem entregou texto ao supervisor. Em teste separado, a fila CLI entregou os dois textos na ordem e preservou a instrução completa, mas `/compactar` abriu turno comum; não confirmou compactação nativa. Digitar o comando manualmente no composer é uma rota diferente e funcional segundo o desenvolvedor. Não configure duas mensagens comuns nem um temporizador como substitutos. A automação só pode ser habilitada quando o cliente oferecer acionamento nativo e fila comprovada; sem fila segura, o prompt deve aguardar confirmação nativa. Instalar esta norma não cria essa capacidade. Os callbacks atuais preservam suas instruções e controles de intenção. Usar manualmente o comando da UI não comprova automação nem dispensa os testes de sequência/retentativa. Não alterar banco de histórico ou criar outra instância para compactar a conversa viva.

O Desktop oferece **Compactar** no menu `/` (`/compactar` em pt-BR). A ação automática depende de o cliente expor esse recurso ao agente na conversa viva. Um botão disponível para o usuário não garante essa interface programática. Na sessão verificada, ela não está exposta: a obrigação global fica instalada, mas a execução automática permanece **impedida**, não concluída. O supervisor deve informar esse limite. Usar manualmente o comando é uma alternativa humana; não é prova da automação solicitada. Não enviar o texto `/compactar` como mensagem comum, editar bancos de histórico ou compactar uma cópia da conversa.

Para migrar o identificador e disponibilizar a revisão compatível, a partir da raiz do repositório:

```powershell
& .\src\install.ps1 -GlobalRulesOnly
```

O instalador descobre CODEX_HOME e respeita AGENTS.override.md quando presente, preservando as demais instruções com backup. Essa operação não inicia/interrompe Worker, troca modelo/esforço, cria tarefa ou abre Desktop. O módulo oficial é carregado da revisão indicada em `governance.lock.json`. [Protocolo oficial de compactação](https://learn.chatgpt.com/docs/app-server#trigger-thread-compaction).

## Opcional: continuar o supervisor depois da restauração da cota

Após reinício inesperado, o runtime reconstrói um índice ativo corrompido a partir dos estados íntegros e preserva o original com hash. Se o recibo de envio estiver corrompido, o job fica com entrega `AMBIGUOUS`: conferir o chat de origem é obrigatório antes de qualquer reenvio. Os arquivos críticos são sincronizados antes da substituição atômica; isso reduz perda por interrupção, sem garantir a integridade de hardware ou energia.

Sem job ativo, o índice reconstruído fica ausente, representação compatível com servidores MCP anteriores ainda carregados na sessão. Atualizar arquivos não recarrega automaticamente módulos de um processo existente. Se a sessão continuar retornando erro antigo já corrigido e nenhum job tiver sido criado, use a ponte instalada descrita abaixo; ela inicia o servidor atualizado, preserva os mesmos contratos e a entrega ao chat. Nunca reenvie uma mutação cuja execução esteja incerta.

O atualizador usa a mesma recuperação com raiz destino explícita antes de verificar jobs ativos. Assim, pode atualizar uma instalação antiga cujo `active.json` esteja corrompido; estados inválidos ou múltiplos jobs ativos impedem a atualização com diagnóstico, preservando os originais.

No monitor, o evento `strategy_adaptation` indica duas ações sem progresso: o runtime orientou uma alternativa legítima e informou comandos obrigatórios pendentes. A guarda continua interrompendo quatro ações improdutivas; a orientação não concede acesso adicional nem transforma testes em implementação.

No verificador textual, declare os trechos exatos que o arquivo deve conter em `authorized_commands[0].required_text`. Para um teste inline de comportamento, `acceptance_arg: 1` torna público somente o segundo argumento de `args` (por exemplo, o código de `node -e`). Selecione apenas conteúdo apropriado ao modelo. O Worker recebe os critérios antes de editar e o comando continua obrigatório após a gravação.

Para uma edição cujo aceite caiba em um único teste, envie `finish_after_validation: true`, um único `required_change_paths`, o ID do verificador read-only em `required_command_ids` e `commit_policy: "supervisor"`. Declare os insumos em `required_read_paths`. O runtime faz essas leituras, entrega os resultados ao modelo para a edição e executa o teste após a mudança líquida. O recibo identifica alvo e comando. Use o modo convencional quando a entrega exigir explicação do modelo, vários alvos ou commit pelo Worker.

Se o job criou o arquivo ou editou trechos de um alvo inteiramente lido com teste independente, e o verificador é `node --test` com `network: false` e `repeatable: true`, uma falha de asserção permite uma única edição localizada antes de repetir o mesmo comando. O Worker confere o estado Git e o conteúdo do alvo, preserva a primeira falha e exige aprovação dos mesmos testes, sem omissões. A revisão do Supervisor ainda deve conferir o significado das asserções. Para separar a implementação do critério de aceite, use um arquivo de teste independente.

O monitor mostra separadamente a entrada na fila, o início da execução e os respectivos tempos. O estado persistido identifica a situação do job. A indicação de saúde avisa se o processo sumiu, se o sinal de vida atrasou ou se faltam partes novas da resposta. O serviço local recupera a reserva antes da interface e da entrega. A geração em andamento envia apenas sinais de progresso ao monitor. Duas tentativas seguidas sem conteúdo até o timeout encerram a operação e liberam a fila. Confira o diagnóstico antes de uma nova unidade.

Em análise de leitura sem formato obrigatório, duas consultas consecutivas sem evidência nova acionam a síntese local quando as leituras e os comandos obrigatórios já foram atendidos. Se faltar prova, o Worker deve indicar a lacuna com `NEEDS_SUPERVISOR`.

Se `local_analyze` recusar escrita após estagnação reiterada, o diagnóstico identifica o último job. Para uma tentativa corretiva, declare um alvo em `required_change_paths`, uma validação em `required_command_ids` com comando autorizado correspondente e `recovery: {previous_job_id, change}`. Inclua em `task` o texto literal de `change` com a evidência e a mudança técnica. Se essa tentativa também estagnar, corrija o impedimento. Uma validação determinística read-only da correção pode liberar o fluxo quando estiver vinculada por `recovery` e executar com sucesso os comandos verificadores de `required_command_ids` em `command_sequence`. O Supervisor confere a pertinência do teste. O runner atualizado recusa escrita cognitiva proveniente de um servidor antigo antes da inferência. A ponte instalada carrega o servidor atualizado.

Após concluir a instalação e autenticação descritas neste artigo, o componente separado `src/supervisor/` pode acompanhar uma conversa autorizada sem inferência. Fluxo: **telemetria oficial → saldo ≤10% → tarefa em reset+60s → prontidão → `continue` único → confirmação**. Ele não altera o Worker nem o modelo/esforço do chat.

No PowerShell, a partir da raiz obtida deste repositório:

**A cobertura é por conversa.** Execute a instalação para cada chat autorizado; instalar somente um chat não protege os demais, mesmo no mesmo projeto ou conta. Os destinos e tarefas ficam separados pelo ID. A disponibilidade do Worker não instala automaticamente este componente.

Atualizações do Desktop podem mudar o caminho versionado de `codex.exe`: a instalação e cada passagem recuperam automaticamente um CLI disponível pelos mecanismos de descoberta já instalados. Não edite manualmente o hash da pasta. Se nenhuma alternativa válida existir, o estado registra `CODEX_CLI_UNAVAILABLE` e preserva os eventos para recuperação posterior.

Com autorização U6C vigente, se o último turno falhou com o código verificável `usageLimitExceeded`, a recuperação também cobre esse incidente: aguarda reset+60s se a cota continuar limitada, ou retoma na próxima passagem se a restauração já ocorreu. Essa recuperação tardia fica identificada no evento e não é apresentada como disparo pontual no passado. Um turno novo iniciado manualmente antes do envio resolve a pendência sem outro `continue`.

Se a cota voltar antes do prazo previsto, o mesmo evento ainda não enviado é replanejado; não se cria outra solicitação. Com as janelas observadas abaixo do limiar, conserva o prazo anterior quando mais próximo; caso contrário, usa a observação+60s e retira espera de quota obsoleta. `OBSERVED_QUOTA_RECOVERY` registra essa decisão. Consultas seguintes não adiam o horário. A consulta não revela o instante exato de uma restauração manual; esta alternativa é verificável, mas não promete precisão temporal impossível. Pausas e envios já iniciados/ambíguos continuam protegidos.

A guarda compartilhada C9R distingue essa falha de quota de cancelamento. Um callback antigo recusado como `ORIGIN_TURN_STOPPED`, comprovadamente não enviado, é recuperável na mesma sessão/instância/turno se a causa estruturada continuar sendo quota. O watchdog revalida esse caso; não repete recibos aceitos/ambíguos, não libera pausas explícitas nem abre o Desktop. Para retomada após a quota, SR-001 precisa estar instalado e autorizado **naquela conversa**; atualizar arquivos não remove uma pausa anterior. Os ensaios isolados de quota/restauração não esgotam a conta real nem comprovam um reboot físico.

Eventos de restauração para a mesma origem não enviam duas continuações: a reserva persistida de outro evento prevalece, inclusive quando incerta. Se já há entrada na fila do chat, `WAITING_QUEUED_INPUT` aguarda seu processamento sem mensagem adicional, ativação ou inferência paga de monitoramento. O diagnóstico distingue espera de conclusão; mensagem já aceita pela plataforma não pode ser revogada por uma API inexistente.

Cada episódio pertence à autorização e ao turno de origem. Uma nova autorização legítima não reutiliza nem rearma episódios pausados; o histórico é preservado e o cache mantém um slot por janela. `ORIGIN_HAS_CAUSAL_RECOVERY` indica que a recuperação do incidente já governa aquela origem; janelas proativas antigas não antecipam sua espera nem enviam outra continuação.

Sobrecarga estruturada `serverOverloaded` também preserva uma solicitação autorizada. SR-001 registra `STRUCTURED_SERVICE_BACKOFF`: uma continuação por incidente, espera inicial30s, progressiva até15min entre tentativas ainda sem sucesso naquela autorização. Não há API de prontidão do serviço presumida: a tentativa retoma trabalho pendente, e somente resposta real correlacionada confirma sucesso. Isso não é o intervalo de polling pago nem prazo total do Worker. Cota esgotada continua exigindo restauração verificável; erro genérico, pausa humana, boot ou Desktop fechado não recebem essa autorização. Recibos de callback recuperado conservam causa/data/contagem, sem crescimento por cópias recursivas de histórico.

```powershell
$ConversaS8R = Read-Host 'ID confirmado da conversa original no Codex Desktop'
$RepositorioS8R = Read-Host 'Caminho absoluto do projeto associado a essa conversa'
& ./src/supervisor/install.ps1 -ThreadId $ConversaS8R -RepoPath $RepositorioS8R
```

A abertura/fechamento manual e a intenção humana prevalecem sobre recuperação. Para autorizar retomadas futuras de trabalho pendente na sessão aberta, informe o diretório retornado pelo instalador; `Resume` não envia mensagem imediatamente. Use `Pause` para suspender explicitamente:

```powershell
$DestinoU6C = Read-Host 'Diretório instalado desta conversa'
$ConfigU6C = Join-Path $DestinoU6C 'config.json'
& (Join-Path $DestinoU6C 'platform.ps1') -Action Resume -Config $ConfigU6C
& (Join-Path $DestinoU6C 'platform.ps1') -Action Pause -Config $ConfigU6C
```

Reboot, fechamento/reabertura do Desktop, turno interrompido/substituído ou observação incerta pausam a autorização; abrir o aplicativo novamente não rearma eventos antigos. O script nunca abre Desktop fechado. Em Windows, `continuity.ps1` observa boot e janela/PID/início; outras plataformas ficam bloqueadas por falta de observação implementada. Sem prova da causa de fechamento não se presume crash. `PAUSED_USER` preserva resultados/recibos, sem falso sucesso; uma nova autorização humana permite recuperação compatível. Mensagens já aceitas na fila nativa não têm revogação disponível no CLI verificado; não se altera SQLite para apagá-las.

Enquanto o turno de origem estiver em andamento, `WAITING_ORIGIN_TURN` mantém a conclusão no Worker. O watchdog local verifica a revisão Q8S e o término do turno. Se o resultado já tiver sido revisado, `SUPPRESSED_REVIEWED` encerra a retomada sem chamar o Desktop. A nota zero também conta. Consultar `local_status` ou `local_result` não dispara o envio.

Após o turno, uma conclusão autorizada e ainda sem revisão pede a retomada no chat de origem por `codex queue --resume`. O recibo `QUEUED_TO_CHAT` confirma o enfileiramento. Para uma mensagem pendente, o watchdog confere a revisão, o ID da fila, a identidade da mensagem, o chat, o projeto e o turno antes de selecionar a conversa no Desktop aberto. Uma avaliação posterior ao envio bloqueia a ativação pelo Worker. A fila nativa pode consumir mensagens aceitas anteriormente por conta própria.

Callbacks de jobs novos vinculam sessão, Desktop e turno originador, sem depender de SR-001. Para reaproveitar resultado após pausa, consulte-o no chat original; não reinicie inferência. Somente para callback comprovadamente não enviado (`PAUSED_USER`, `not_sent=true`), existe retomada explícita, sem replay de envio aceito/ambíguo:

```powershell
$WorkerU6C = Read-Host 'Diretório instalado do Worker'
$JobU6C = Read-Host 'ID confirmado do job pausado'
node (Join-Path $WorkerU6C 'delivery.mjs') resume $JobU6C
```

O ID deve ser obtido e confirmado pelas ferramentas do Desktop, junto ao diretório; não use exemplo ou ID de outro chat. O instalador verifica a identidade na API. `-Target`, `-CodexHome`, `-WorkerHome`, `-NodeExe`, `-CodexExe`, `-OllamaExe` e `-ScanMinutes` permitem caminhos/intervalo específicos. A instalação normal usa descoberta de executáveis e `CODEX_HOME`/`LOCAL_WORKER_HOME` quando definidos. Autentique-se no próprio Desktop antes de instalar; não cole tokens em arquivos.

A instalação começa pausada. A tarefa de detecção faz observação gratuita a cada 2 minutos, sem logon/boot nem despertar do SO; somente trabalho pendente sob autorização U6C válida pode criar tarefa no timestamp oficial de restauração +60s. `status.json` e `events/` no destino informado pelo instalador registram operação, impedimentos e confirmação. Verifique uma vez a prontidão com `node <destino>/run.mjs --probe`, substituindo `<destino>` pelo path real instalado. Scripts e configurações canônicos estão integralmente em [src/supervisor](src/supervisor/README.md), incluindo interfaces e comandos de diagnóstico/teste.

Somente na mesma sessão/instância autorizada, se o `continue` exato ainda estiver na fila daquele chat, o script pode ativar seu destino pela rota nativa registrada `codex://threads/<ID confirmado>`, sem enviar outra mensagem. Isso pode selecionar o chat original na UI, uma vez por evento/instância do aplicativo; não abre console transitório. Sem protocolo ou recibo correlacionável, registra impedimento. Ativar o chat não é sucesso: só a resposta final sem erro e com identidade confirmada permite `COMPLETED`.

Não há garantia de pontualidade de um Windows desligado, sem logon ou sem rede. Login que exige pessoa permanece bloqueio explícito. Um recibo sem identidade de mensagem não permite atribuir inequivocamente a resposta ao envio: o estado será `RESPONSE_OBSERVED_UNCORRELATED`, nunca `COMPLETED` presumido. O script não repete envio ambíguo. Tarefas de outros componentes e arquivos pessoais são preservados. Remoção/desativação, retenção e recuperação estão no contrato vinculado; o Worker continua independente deste componente.

A compactação preserva o último lote de respostas de ferramentas até o modelo examiná-lo, incluindo código. Uma conclusão recusada por requisito pendente é marcada como rascunho sem aceite: sob pressão, seu texto público fica integralmente em checkpoint verificado, com reidratação por `context_recall`, e o contexto ativo mantém a recusa/próximo passo. Normas, objetivo e decisões consolidadas não são descartados. O campo `rejected_drafts_archived` aparece no evento de compactação; `rejected_draft=true` identifica a entrada reidratada. Se o checkpoint falhar, o histórico ativo permanece íntegro; uma base irredutível ainda exige segmentação. Raciocínio privado não acompanha esse rascunho. Recibos de execução e commits permanecem no estado preservado; um retorno que não caiba com segurança exige segmentação, sem descarte silencioso. O Git comprova estado/versionamento, mas não substitui leitura dos arquivos necessários à análise.

Quando a leitura de um documento Markdown produzir cópias integralmente idênticas, a compactação pode manter uma única cópia literal ativa. Todas as ocorrências e sua ordem continuam no checkpoint recuperável; instruções humanas, decisões e documentos diferentes permanecem protegidos. Nem um byte é normalizado para decidir igualdade. O evento mostra `D2C` e `markdown_duplicates_deduplicated`, sem expor o conteúdo do documento. O último retorno ainda não visto não é removido. Resumos antigos sem proveniência continuam preservados; não se promete que qualquer base documental caiba na janela disponível.

No monitor, **Todos os jobs** mostra barras de CPU, GPU, RAM e VRAM globais da máquina, atualizadas automaticamente a cada dez segundos. A primeira leitura de CPU pode aparecer indisponível até haver duas amostras. GPU/VRAM exigem a fonte NVIDIA já usada pelo runtime; ausência aparece explicitamente. Abra um job para ver suas métricas e a timeline, com eventos mais recentes no topo; o histórico original permanece intacto.

O runtime instalado inclui `progress-guard.mjs`: repetições determinísticas são bloqueadas antes de executar; quatro ações sem progresso verificável encerram a unidade com diagnóstico. O log `strategy_blocked` registra classes e hashes de ações/estados. Para continuar, corrija a pré-condição, use alternativa autorizada ou conceda ao Worker somente o acesso exato necessário. Não aumente o teto de ciclos para mascarar loops. Retries transitórios seguros continuam limitados; uma falha de validação permanece pendente até passar.

Na atualização pelo instalador do supervisor (`src/supervisor/install.ps1`), `-WaitForIdle` permite aguardar o mutex ocupado sem interromper seu titular; `-IdleWaitSeconds` configura essa espera técnica (padrão180s, entre1 e3600). Sem a opção, a recusa continua imediata. Se o prazo terminar, a instalação não assume aquisição nem sucesso. Essa espera não limita a duração do Worker, não reinicia o runtime e não autoriza retomada de conversa.

O instalador do supervisor carrega explicitamente `Microsoft.PowerShell.Utility` do `$PSHOME` do processo antes das verificações SHA-256. Assim, não depende da autodescoberta de `Get-FileHash` por um `PSModulePath` herdado de outra edição do PowerShell; nenhum perfil ou caminho global de módulos é alterado. Módulo nativo ausente ou inválido interrompe antes dos efeitos de instalação, com erro explícito.

A evidência estruturada fornecida ao Worker é apresentada sem uma camada redundante de escapes quando objeto/array JSON pode ser preservado integralmente. Texto comum e JSON com duplicatas ou representações não canônicas mantêm a forma literal anterior. Isso não altera o contrato `provided_evidence`, a origem, os hashes ou a validação de citações; também não garante compreensão correta. Para citações de código, prefira extrair linhas exatas por script e oferecer opções por `enum` R8V, mantendo a revisão semântica do supervisor.

Para fatos como ordem de sobrescrita, índices e condições, use probes seguros no runtime da linguagem, com controles positivos e negativos e vínculo ao trecho examinado. O supervisor pode executar prova trivial; provas extensas podem usar `command_sequence` no Worker, sem inferência. Não execute código histórico desconhecido nem considere uma resposta JSON válida como prova técnica. O aceite permanece limitado ao comportamento efetivamente verificado.

## Manutenção do próprio Worker

A instalação aplica SW-HYBRID à manutenção do próprio produto. A avaliação de criticidade e a escolha de regime seguem o módulo oficial do Supervisor distribuído pelo agents.md. O contrato abaixo vincula a decisão à operação autorizada.

Após adotar essa governança no repositório do produto, acrescente `-EnableHybridMaintenance` à instalação completa descrita abaixo (também funciona na atualização). Sem essa opção na primeira adoção, mantém-se o veto anterior; atualizações seguintes preservam a escolha. Não combine com `-GlobalRulesOnly`. Preserve o marcador de identidade; mudar caminhos não dispensa a guarda.

Prepare um JSON de `local_analyze` com raiz/conversa confirmadas e a menor unidade já avaliada pelo supervisor. Acrescente `maintenance_supervision` conforme [todos os campos e limites](src/README.md#manutenção-própria-sw-hybrid-v1). Nenhum campo pode ser preenchido pelo Worker. Antes do envio, calcule o vínculo sobre o pedido completo, substituindo somente `scope_sha256` pelo resultado:

```powershell
$PedidoS4W = Read-Host 'Path do JSON da unidade avaliada pelo supervisor'
$InstalacaoS4W = Read-Host 'Path real da instalação do Worker'
$ObjetoS4W = Get-Content -LiteralPath $PedidoS4W -Raw | ConvertFrom-Json
$ObjetoS4W.maintenance_supervision.scope_sha256 = ''
$Base64S4W = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($ObjetoS4W | ConvertTo-Json -Depth 30 -Compress)))
# O calculador e o runtime usam source/content com trim de bordas igual ao MCP.
# Whitespace interno é preservado; mudanças no conteúdo exigem novo hash/avaliação.
$HashS4W = & node (Join-Path $InstalacaoS4W 'delegation-policy.mjs') --hash-base64 $Base64S4W
if ($LASTEXITCODE -ne 0 -or $HashS4W -notmatch '^[a-f0-9]{64}$') { throw 'Vínculo não calculado; não envie o job.' }
$ObjetoS4W.maintenance_supervision.scope_sha256 = [string]$HashS4W
$Base64S4W = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($ObjetoS4W | ConvertTo-Json -Depth 30 -Compress)))
# Somente se o catálogo nativo estiver desatualizado: mesma ponte, guardas e entrega.
& node (Join-Path $InstalacaoS4W 'mcp-call.mjs') local_analyze $Base64S4W
if ($LASTEXITCODE -ne 0) { throw 'Pedido não confirmado; reconcilie os efeitos antes de tentar novamente.' }
```

No catálogo nativo, envie o mesmo objeto com o hash conferido. Modificar tarefa, comandos, paths, requisitos ou avaliação invalida o vínculo; reavalie antes de recalcular. O hash confere consistência, não autentica nem certifica a nota. Estagiário em escrita tem uma ação com efeito exatamente aprovada e commit pelo supervisor. Outra tentativa exige checkpoint: efeito anterior é preservado, classificação `NEEDS_SUPERVISOR`, retomada por evento e revisão antes da próxima unidade. Leitura/validação autorizada continua possível. Não há troca de modelo, polling pago ou replay de efeitos.

## Objetivo e percurso

**Consulta independente do painel (S6D):** `local_status` preserva o estado real mesmo se a recuperação da interface falhar. `monitor_status=AVAILABLE` acompanha os links válidos; `UNAVAILABLE` traz URLs null e diagnóstico sanitizado em `monitor_error`. Isso não muda o status do job nem autoriza reenviá-lo. Use `local_monitor` para tentar recuperar o painel; falha dessa ferramenta continua explícita. `local_result` não depende da UI. A criação de novos jobs continua exigindo interface disponível. Sessões MCP antigas podem manter código anterior em memória: enquanto não recarregarem, use a ponte instalada atualizada já documentada. Fonte do endpoint: `server.mts`; `server.mjs` é gerado, não recebe edição manual.

### Contrato de saída verificável (R8V)

Quando houver limite/formato exato, acrescente `response_contract` ao objeto de `local_analyze` **antes** de calcular o hash de manutenção, quando aplicável. Exemplo fictício: para evidência fornecida cujo `content` é `{"receipt":"Comando exemplo: exit_code=0"}`, use este fragmento; ele não documenta execução real:

```json
{"response_contract":{"version":1,"max_words":80,"json_schema":{"type":"object","properties":{"quote":{"type":"string","maxLength":120}},"required":["quote"],"additionalProperties":false},"citations":[{"output_pointer":"/quote","source_pointer":"/receipt"}]}}
```

`max_words` conta unidades separadas por whitespace na saída do modelo, antes dos rodapés. JSON usa schema nativo do Ollama e Zod existente para validar; não há biblioteca adicional. O resultado do MCP mantém o texto e os rodapés verificáveis anteriores: **somente o corpo anterior a `EXECUÇÃO COMPROVADA PELO RUNTIME` é o JSON do modelo**. Não interprete o relatório inteiro como JSON. Forma e citação corretas não comprovam a conclusão semântica.

Schema raiz objeto com `properties`, `required` e `additionalProperties:false`. Tipos aceitos: objeto, array limitado por `maxItems`, string limitada por `maxLength`, número/inteiro, boolean e null; enum escalar opcional. Sem regex, refs remotas ou palavras-chave não admitidas. Limites:8192 caracteres,64 nós/profundidade8,32 campos/itens/enum; strings≤4000,descrições≤240,nomes≤120,magnitude numérica≤1e12. `max_words`:1–2000. Até16 citações; pointers≤256 caracteres/profundidade12, com `~1` para `/` e `~0` para `~`. Fonte deve ser string JSON; citação não vazia e contínua, sem trocar campo ou unir lacunas.

JSON estruturado exige `read-only` e `provided_evidence`, sem leituras/comandos adicionais obrigatórios/autorizados; o decoder não disponibiliza ferramentas nessa rota. Limite textual sem schema também compõe os demais fluxos existentes. Recebimento RUNNING deve informar `response_contract_version:1`; se faltar, reconcilie o pedido sem criar outro job. Em sessão antiga, use a ponte instalada com o mesmo objeto/Base64 descrita neste artigo.

Saída inválida recebe uma correção orientada; nova recusa produz WORKER_INCOMPLETE/RESPONSE_CONTRACT. Sequência determinística não repete comandos para corrigir saída. `jobs/<job_id>/response-contract-rejections.json` preserva até duas saídas públicas, hash/tamanho/diagnóstico e truncamento explícito se exceder16000 caracteres, sem raciocínio privado. Os registros seguem a retenção/exclusão do job. Contexto/modelo/recursos e intenções humanas não são alterados. Teste real da instalação permanece documentado separadamente; não confunda validação formal com infalibilidade.

### Revisão de qualidade pelo supervisor (Q8S)

O status informa como a execução terminou; a nota informa a qualidade examinada. Após receber `local_result` e concluir a revisão proporcional, o supervisor registra `local_review` com `job_id`, `receipt_id`, `receipt_token`, `expected_revision`, `review_complete:true`, `reviewer_thread_id`, `reviewer_repo_path`, `score` e `reason` opcional. Use os campos do recibo retornado, a conversa/diretório atuais efetivamente confirmados e os dados já revisados. O token é credencial local transitória: não publique nem copie em documentação/logs. Não chame outro modelo para pontuar.

O módulo oficial do Supervisor define a rubrica de qualidade. A API aceita inteiros de 0 a 10 e exige motivo verificável de até 360 caracteres nas faixas ≤3 e ≥8. A ausência de nota permanece explícita. CANCELLED fica fora da avaliação.

O recibo vincula pedido e retorno por hashes; emiti-lo não comprova recebimento/exame. O supervisor os confirma expressamente ao registrar. Uma nota só é aceita para retorno terminal inalterado, com credencial e versão válidas. Reenvio idêntico é idempotente; divergência concorrente exige conferir a revisão atual, sem sobrescrever cegamente. O histórico fica em `jobs/<job_id>/supervisor-review.json`, acompanha retenção/exclusão desse job e limita-se a16 retornos distintos/32 revisões por retorno, sem descarte silencioso ao atingir o limite. Esses controles não isolam processos do mesmo usuário do SO. Instale/atualize pelo procedimento deste artigo para distribuir o módulo; sessões antigas podem usar a ponte instalada.

No monitor, a coluna **Qualidade** mostra a nota atual ou ausência explícita de avaliação. Abra o job para consultar motivo, horário e histórico de revisões. Retorno modificado fica **Revisão pendente**; registro ilegível fica **Indisponível**, sem nota presumida. As atualizações usam o fluxo automático existente, sem reload, e nunca atribuem nota. O painel não expõe credenciais nem oferece atribuição pelo Worker. A regra global reproduzida abaixo exige avaliação no checkpoint normal, e o callback lembra essa etapa; a efetiva revisão/atribuição continua sendo responsabilidade do supervisor. Ausência de recibo em versão antiga é limitação explícita: não fabrique token nem repita consulta proibida.

**Migração de revisão já concluída antes de Q8S:** `local_review` também aceita `legacy_received:{source,status,error_kind,result_sha256,supervisor_final_sha256}` em lugar de `receipt_id`/`receipt_token`, com `expected_revision:0` e os demais campos normais. Calcule SHA-256 UTF-8 dos textos efetivamente recebidos e reutilize a revisão existente; `source` identifica o recebimento/checkpoint (12–512 caracteres, sem segredos). A API confere conteúdo/status persistidos e exige job sem registro Q8S. Divergência recusa sem escrita; retry absolutamente idêntico confirma apenas a primeira importação inalterada. Não é atalho para alterar avaliação existente nem prova técnica de exame cognitivo. Ausência da evidência recebida impede migração; mantenha pendência.

`command_sequence` não carrega política GPU nem prepara/compacta contexto: não depende do Ollama ou do teto de ciclos de inferência. Cada comando mantém seu timeout técnico, autorização, evidência e validação; a sequência tem no máximo 32 IDs distintos e para no primeiro erro. Se os comandos passarem, mas faltar a alteração, validação ou commit exigido pelo contrato, o resultado informa essa pendência específica, sem repetir comandos nem alegar esgotamento de ciclos. Recursos consumidos pelo executável autorizado ainda precisam ser avaliados pelo supervisor antes da delegação.

Declare em `required_change_paths` todos os arquivos que a unidade deve produzir ou alterar. O runtime compara seus hashes antes/depois, inclusive para arquivos ignorados pelo Git; conteúdo idêntico, alteração revertida e mudança somente em outro arquivo não satisfazem essa prova. Esses hashes também permitem reconhecer progresso real quando a saída textual do comando se repete. Em `completion_verified`, `declared_changes_verified` e `git_unchanged` distinguem a prova dos alvos do estado Git; indisponibilidade de Git aparece como `null`. Para relatórios privados ignorados ou unidades sem autorização de commit, use `commit_policy='supervisor'`: o supervisor revisa e versiona a unidade pertinente, sem adicionar segredos ao Git. Mudança de bytes não comprova autoria ou qualidade semântica nem dispensa validação.

Para analisar evidências já verificadas sem repetir exploração, envie `provided_evidence: {"source":"origem rastreável", "content":"evidência mínima"}` em `read-only` (valores fictícios). Limites: origem de 1–1024 caracteres e conteúdo de 1–12000, sem segredos. Não dispensa leituras/comandos declarados obrigatórios e não prova execução pelo Worker. O recibo distingue a base fornecida de leituras próprias.

Recibos históricos documentam execução na origem indicada; ausência de ferramentas próprias do auditor não os invalida. Eles não provam conteúdo atual ou aceite semântico. A tarefa vigente pode definir JSON, código ou resposta curta em lugar do template padrão, mantendo limitações e impedimentos reais. O rodapé verificável acrescentado pelo runtime continua separado da resposta do modelo.

Tarefas, comandos e respostas antigas citados no conteúdo são dados para análise. O runtime coloca a evidência antes da tarefa atual, que permanece no bloco protegido pela compactação. Ao pedir uma auditoria, confira se o retorno realmente avalia a resposta antiga: copiá-la não cumpre a solicitação, mesmo com status `COMPLETED`. Preserve o resultado e corrija o contexto/escopo antes de uma nova unidade menor.

A remoção e a retenção também abrangem checkpoints em `context/`. Links ou diretórios inesperados bloqueiam a limpeza com diagnóstico; backups recuperáveis continuam protegidos. Use a lixeira do monitor para excluir um job terminal, nunca apague pastas compartilhadas para contornar uma falha.

O Worker pode usar CLIs, scripts e integrações realmente disponíveis, com comandos exatos autorizados e efeitos proporcionais ao risco. Para leitura, declare `authorized_commands[].mode='read-only'`; rede exige autorização de destinos/efeitos e `network=true`. Esses campos não são sandbox nem firewall do programa: cabe ao supervisor verificar o script/argv. `latency.json` é atualizado pelo runner, sem contagem manual duplicada. `QUEUED_TO_CHAT` significa mensagem enfileirada; um turno interrompido ou bloqueado pela cota do supervisor permanece pendente mesmo com entrega correta.

Execute sequências determinísticas diretamente com ferramentas gratuitas. Quando houver motivo técnico proporcional para usar o runner, registre-o. Para delegar com aceite verificável, informe `required_read_paths` (arquivos relativos de evidência) e `required_command_ids` (IDs cuja execução deve passar). Para uma sequência totalmente preparada, use `command_sequence: ["preparar", "validar"]`, com ambos os comandos em `authorized_commands`: não há inferência nesse fluxo, e erro interrompe a sequência sem retry de mutação. Os nomes são exemplos fictícios. Autorize apenas comandos que respeitem a governança do alvo; confira dependências antes de enviar. `repeatable` é `false` por padrão; use `true` somente para reexecução segura necessária, como testes após edição. `commit_policy` é `worker` por padrão; `supervisor` significa que o supervisor fará o commit imediato após revisão, inclusive quando houver alterações herdadas. Não significa dispensar commit. O resultado contém recibos e cada job guarda `evidence.jsonl` privado (até 16 MiB) para auditoria.

Este guia reproduz a instalação do `localWorker` em um Windows 11 2025H2 ou posterior **limpo**. O Worker usa Ollama para tarefas extensas em um repositório, persiste cada job e devolve o resultado ao **mesmo chat** do Codex Desktop. O supervisor decide e revisa; o usuário continua escolhendo o GPT e seu esforço de raciocínio normalmente.

Ao receber uma FT ampla, o supervisor identifica as menores unidades funcionais e pode delegar ao Worker também levantamentos ou partes do planejamento. Cada job tem objetivo e aceite delimitados; a conclusão oferece um checkpoint para conferir direção e qualidade antes do próximo. Essa supervisão por eventos evita tanto processamento pago contínuo quanto horas de execução em uma direção incorreta. O contrato permanente está em `RCF.md`, seção “Supervisão responsável e segmentada”.

```text
Pessoa ─► chat Codex Desktop ─► MCP localWorker ─► Ollama local
            ▲                       │                  │
            └───── codex queue ◄──── resultado persistido ◄┘
                    mesmo chat; revisão final
```

| Etapa | Resultado esperado |
| --- | --- |
| Instalar programas | Git, Node.js, npm, Codex e Ollama respondem. |
| Preparar o modelo | `qwen3-coder-next-32k` aparece no Ollama. |
| Instalar o MCP e instruções | `local_analyze` aparece no Desktop; tarefas adequadas usam o Worker sem pedido repetido. |
| Validar | O job conclui e o chat de origem retoma para `local_result` e revisão. |
| Acompanhar | `monitor_index_url` lista os jobs retidos e `monitor_url` mostra o detalhe; fechar a página não altera o job. |

Os caminhos neste artigo são calculados a partir da máquina. Um caminho como `C:\Exemplo\projeto` é **fictício**, nunca um local presumido. Execute os comandos em PowerShell como o usuário do Codex; aceite elevação somente quando o Windows a pedir para instalar aplicativos ou registrar uma tarefa. As verificações Node dos instaladores preservam aspas no Windows PowerShell 5.1 e no PowerShell 7, sem exigir troca de shell. Tenha internet, autorização de instalação e espaço para um modelo Ollama de dezenas de GB. Não coloque tokens, senhas nem dados privados nos exemplos.

## 1. Instalar programas e obter a fonte

1. Abra PowerShell e teste `winget --version`. Se não existir, instale/atualize **App Installer** pela Microsoft Store e reabra o terminal; os instaladores oficiais também podem ser usados sem `winget`.
2. Instale [Git para Windows](https://git-scm.com/download/win), [Node.js 22 ou posterior, edição LTS](https://nodejs.org/en/download) com npm, [Ollama para Windows](https://ollama.com/download/windows) e [Codex Desktop para Windows](https://learn.chatgpt.com/docs/windows/windows-app). O Desktop também pode ser instalado por `winget install --id 9PLM9XGG6VKS -s msstore`. Abra o Desktop, entre na conta e crie/abra um projeto com o repositório de trabalho.
3. Instale o Codex CLI: `npm install -g @openai/codex`. A entrega exige `codex queue` com `--thread` e `--message`; confirme em `codex queue --help`. Atualize o Desktop/CLI se faltar essa função.
4. Obtenha uma cópia **integral** deste projeto, incluindo `src/install.ps1`, `src/localworker/` e o lockfile. Use `git clone https://github.com/JeanCarloEM/gpt-localworker.git <PASTA_ESCOLHIDA>` ou um pacote íntegro da mesma distribuição. O marcador é escolhido por você; nenhum caminho local é presumido.

Confirme cada instalação:

```powershell
git --version
node --version
npm --version
codex --version
codex queue --help
ollama --version
```

## 2. Preparar Ollama e o modelo

Abra Ollama. A API local deve responder; se não responder, inicie o aplicativo ou execute `ollama serve` em outro terminal. Antes do download, pode escolher outro volume para modelos com a variável de usuário `OLLAMA_MODELS` e reiniciar Ollama, conforme a [documentação Windows](https://docs.ollama.com/windows). A configuração atual usa o modelo base Q4 com janela de 32.768 tokens:

```powershell
Invoke-RestMethod 'http://127.0.0.1:11434/api/version'
ollama pull qwen3-coder-next:q4_K_M
$ModelFile = Join-Path $env:TEMP 'localworker-qwen32k.Modelfile'
[IO.File]::WriteAllText($ModelFile, "FROM qwen3-coder-next:q4_K_M`nPARAMETER num_ctx 32768`n", [Text.UTF8Encoding]::new($false))
ollama create qwen3-coder-next-32k -f $ModelFile
ollama list
```

`qwen3-coder-next-32k` deve aparecer na lista. Se faltar espaço, escolha um volume adequado e repita o download; preserve arquivos pessoais. Veja a sintaxe do [Modelfile](https://docs.ollama.com/modelfile).

### Recuperação de uma operação interrompida

O watchdog e o monitor funcionam localmente. O chat pode aguardar o evento de conclusão sem consultar o estado em sequência. Após mais de dois minutos sem sinal do processo, o watchdog verifica a reserva, a identidade do processo e o último ponto seguro. Há até três recuperações por job. O arquivo privado `resume.json` conserva as mensagens, os recibos e os limites da etapa. Uma divergência no pedido, no conteúdo verificado ou no runtime bloqueia a continuação.

O Worker invalida o ponto seguro antes de chamar uma ferramenta. Se houver queda durante uma ação sem recibo, confira o diagnóstico e os efeitos preservados antes de autorizar outra intervenção. Um resultado já gravado tem prioridade sobre uma nova inferência. O cancelamento continua valendo.

Cada tentativa de inferência tem limite padrão de 15 minutos mesmo sem teto global. A variável `LOCAL_OLLAMA_ATTEMPT_TIMEOUT_MS` ajusta esse limite em milissegundos. No Windows, após recusa em `http://127.0.0.1:11434`, o Worker pode iniciar o Ollama instalado na pasta padrão do usuário. Para substituir um servidor travado, exige duas falhas de saúde e confere o recibo de inicialização, o executável, o processo e a porta. Serviços externos ou iniciados por terceiros continuam sob responsabilidade do respectivo gerenciador.

### Recursos e fluidez do Windows

O Worker limita automaticamente os threads de CPU por requisição a no máximo 75% dos processadores lógicos; isso reserva capacidade potencial para o sistema, embora outros aplicativos também possam usá-la. Quando a RAM disponível cai abaixo da reserva de 10% ou 4 GiB (o maior valor), ele aguarda até dois minutos e tenta descarregar somente o próprio modelo Ollama carregado; após liberação comprovada, concede nova janela de até dois minutos sem reduzir a reserva do Windows. Em GPU NVIDIA mensurável, também aguarda se a VRAM livre não satisfizer a reserva de 10% ou 512 MiB (o maior). O Ollama distribui camadas entre GPU e CPU conforme a memória disponível; o instalador contabiliza pelo menos 20% da menor GPU NVIDIA como margem no planejamento de carga via `OLLAMA_GPU_OVERHEAD`. Essa opção é uma estimativa de carga, não um limite rígido: a alocação real e outros aplicativos podem consumir VRAM adicional. `LOCAL_WORKER_GPU_RESERVE_BYTES` permite definir um mínimo em bytes antes de instalar; valor preexistente maior não é reduzido. Se a VRAM cair abaixo da reserva **após** uma inferência, o Worker registra o evento, reduz automaticamente as camadas de GPU da próxima requisição e descarrega seu modelo; a calibração é reutilizada por até sete dias enquanto o modelo e a memória disponível permanecerem equivalentes. Sem pressão, mantém o modelo por até dois minutos ociosos, ajustáveis por `LOCAL_OLLAMA_KEEP_ALIVE`. Essas opções protegem a capacidade para o SO sem prometer que a VRAM livre ficará constante durante uma inferência já iniciada. [Ollama: alocação e concorrência e descarga do modelo](https://docs.ollama.com/faq), [opção de reserva de VRAM](https://github.com/ollama/ollama/blob/main/envconfig/config.go).

Se a saída do instalador contiver `ollama_restart_required_for_gpu_reserve: true`, feche o Ollama pela bandeja do Windows e abra-o novamente **após os jobs atuais terminarem**. A variável de usuário só é lida quando o servidor inicia. Confirme com `ollama ps` que o modelo usa CPU/GPU conforme a máquina e acompanhe a RAM/VRAM pelo Monitor do Worker; o instalador não interrompe jobs alheios para forçar a mudança.

## 3. Instalar o Worker como MCP

Na fonte que mantém a instalação de uso, configure `core.hooksPath` como `.githooks` e registre o destino já instalado com `git config --local localworker.installRoot "<diretório do Worker>"`. Commit e merge de alteração funcional acionam o instalador. Para concluir uma instalação pendente, execute `powershell.exe -NoProfile -File scripts/install-in-use.ps1 -WorkerHome "<diretório do Worker>"`. A revisão instalada pode ser consultada por `git config --local --get localworker.installedCommit`.


O instalador portável em `src/install.ps1` também instala os pré-requisitos da etapa 1, prepara o modelo da etapa 2, configura MCP/instruções globais e registra watchdog. As etapas 1 e 2 permitem inspecionar cada programa antes de executar a automação. Execute em PowerShell:

```powershell
$Source = (Resolve-Path -LiteralPath '<PASTA_ESCOLHIDA>').Path
& (Join-Path $Source 'src/install.ps1')
```

Na primeira execução, aceite os prompts de instalação e autentique o Codex Desktop na sua conta. Repita o mesmo comando após atualização da fonte: o instalador identifica instalação existente, atualiza com backups e preserva jobs em execução. Se `winget` faltar, o instalador tenta registrar o App Installer, instalar o pacote oficial assinado e abrir a Microsoft Store para concluir a instalação. A execução com `-SkipPrerequisites` pressupõe que os programas já estejam disponíveis e serve para ambientes de teste; `-SkipModel`, `-SkipWatchdog` e `-SkipGlobalRules` isolam verificações específicas. Todos os valores substituíveis constam em [src/README.md](src/README.md).

### Equivalente manual e configuração gerada

Para inspecionar ou reproduzir cada passo sem o orquestrador, substitua `<PASTA_REAL_DO_PROJETO>` pelo caminho da fonte recebida. O destino e a base Codex derivam do perfil do usuário; se `CODEX_HOME` já existir, preserve esse valor. `npm ci` precisa de internet numa máquina limpa.

```powershell
$Source = (Resolve-Path -LiteralPath '<PASTA_REAL_DO_PROJETO>').Path
$WorkerHome = Join-Path $env:USERPROFILE '.codex-local-worker'
$CodexHome = if ($env:CODEX_HOME) { $env:CODEX_HOME } else { Join-Path $env:USERPROFILE '.codex' }
$CodexConfig = Join-Path $CodexHome 'config.toml'
$NodeExe = (Get-Command node.exe -ErrorAction Stop).Source
$NpmExe = (Get-Command npm.cmd -ErrorAction Stop).Source
$CodexExe = (Get-Command codex.exe -ErrorAction SilentlyContinue).Source
if (-not $CodexExe) {
  $NpmRoot = (& $NpmExe root -g).Trim()
  $CodexExe = (Get-ChildItem -LiteralPath (Join-Path $NpmRoot '@openai\codex') -Filter codex.exe -Recurse -File -ErrorAction SilentlyContinue | Select-Object -First 1).FullName
}
if (-not $CodexExe) { throw 'codex.exe não encontrado; atualize Codex Desktop/CLI.' }
& (Join-Path $Source 'src/localworker/install.ps1') -Target $WorkerHome -CodexConfig $CodexConfig -NodePath $NodeExe -NpmCommand $NpmExe -CodexCommand $CodexExe -WorkerModel 'qwen3-coder-next-32k' -MaintenanceRepo $Source
```

O instalador verifica Node 22+, CLI com `queue`, arquivos fonte e destino; prepara uma área temporária, executa `npm ci --ignore-scripts` com tentativa de cache isolado se necessário, faz backup de `config.toml` e registra o MCP pelo CLI oficial. Reexecuções atualizam os arquivos e **reparam o registro MCP caso tenha desaparecido**, com backup e confirmação por `codex mcp get`; jobs em execução impedem a atualização do runtime. Se existir registro com comando diferente, o instalador interrompe a alteração da configuração e informa o conflito. A configuração produzida é equivalente à abaixo; os marcadores representam **valores reais calculados**, não texto a copiar literalmente:

```toml
mcp_optional_startup_grace_ms = 5000

[mcp_servers.localworker]
command = "<CAMINHO_REAL_DE_NODE.EXE>"
args = ["<CAMINHO_REAL_DO_WORKER>/server.mjs"]
startup_timeout_sec = 120
```

O `config.json` instalado recebe os caminhos reais em `maintenance_repo` e `codex_command`, além destes valores reproduzíveis:

```json
{
  "model": "qwen3-coder-next-32k",
  "ollama_url": "http://127.0.0.1:11434",
  "timeout_ms": 0,
  "max_steps": 40,
  "ollama_attempts": 4
}
```

No Desktop, confira o servidor em **Settings → MCP servers** e reinicie o aplicativo para recarregar `config.toml`. No PowerShell, defina `$env:CODEX_HOME = $CodexHome` e execute `& $CodexExe mcp list`; ele deve mostrar `localworker`. O caminho explícito evita consultar outro perfil do CLI em uma sessão isolada. Se não mostrar, execute novamente `src/install.ps1`. O watchdog agendado também repara uma perda posterior do registro sem reiniciar jobs. Uma conversa já iniciada pode usar a ponte abaixo imediatamente; para exibir as ferramentas nativas, o Desktop precisa recarregar seu catálogo. O valor de 5 s é uma janela para o catálogo inicial aguardar o MCP opcional; não limita a duração do job.

Se uma conversa já iniciada ainda não tiver `local_analyze`/`local_result`, use a ponte instalada para chamar **o mesmo servidor MCP** sem abrir outra conversa. Primeiro confirme pelo recurso de chats do Desktop que `$env:CODEX_THREAD_ID` é o ID desta conversa e que o diretório corresponde a `$RepoPath`; defina `$TaskText` com a unidade a delegar. No PowerShell:

```powershell
$request = @{ repoPath = $RepoPath; task = $TaskText; mode = 'read-only'; thread_id = $env:CODEX_THREAD_ID }
$encoded = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($request | ConvertTo-Json -Compress -Depth 10)))
& $NodeExe (Join-Path $WorkerHome 'mcp-call.mjs') local_analyze $encoded
```

Para consultar um job já concluído, substitua `$request` por `@{ job_id = $JobId }` e `local_analyze` por `local_result`. Em escrita autorizada, use `mode='write'`, `expect_changes=$true` e, se conhecidos, `required_change_paths`. O resultado JSON e o `job_id` são os mesmos da ferramenta MCP; ao terminar, o runner envia a retomada ao chat validado. A ponte recebe Base64 para que texto do pedido nunca seja interpolado como comando de shell. Ela não contorna a política de manutenção própria ou qualquer guarda.

### Acompanhamento e diagnóstico

Cada `local_analyze` devolve `job_id`, estado, `monitor_url` (detalhe) e `monitor_index_url` (inventário). `local_monitor` fornece o link atual do inventário sem `job_id`; `node <PASTA_DO_WORKER>/monitor.mjs index` faz o mesmo fora do MCP. Abra os links no navegador da mesma máquina quando quiser observar os jobs; fechá-la não altera a execução. Guarde os links como informação privada: contêm uma chave temporária de acesso local. O serviço escuta apenas em `127.0.0.1`, roda separado do runner e o watchdog o recupera após reinício. O inventário filtra por repositório Git e status, ordena por tempo ou status em ambos os sentidos e começa pelo mais recente. O detalhe apresenta duração, ciclos, ferramentas, caminhos acessados, eventos em ordem cronológica, erros, retries, entrega e tokens de entrada/saída. Logo abaixo dos cards, a seção Recursos mostra barras para CPU, CPU Ollama, RAM, RAM Ollama, GPU e VRAM. Percentuais de CPU/GPU são medidos; RAM/VRAM mostram uso e capacidade observada. Uma barra neutra indica medição indisponível, sem total presumido. Os processos Ollama podem atender outros jobs, portanto sua medição não representa uso exclusivo do job aberto. Contexto não comprovado aparece como indisponível; o custo de API da inferência Ollama local é zero, sem estimar energia. A UI atualiza sem recarga a cada três segundos no detalhe e dez segundos no inventário enquanto visível. Não mostra conteúdo dos arquivos nem raciocínio privado do modelo.

Na última coluna do inventário e no cabeçalho do detalhe, **STOP** aparece para job ativo e **lixeira** para job terminal. STOP mostra animação durante a tentativa, bloqueia outro clique e solicita a interrupção somente daquele `job_id`. O estado muda para `CANCELLED` apenas depois de verificar que o runner terminou; a entrega ao chat desse job fica `SUPPRESSED_CANCELLED`. Se o encerramento não for confirmável, a UI restaura STOP e informa o erro. A lixeira pede confirmação e apaga definitivamente o histórico exclusivo do job. Se a limpeza falhar após começar, `DELETE_PENDING` permanece visível para nova tentativa. Backups recuperáveis de arquivo apagado pelo Worker são protegidos para evitar perda de dados: se estiverem ligados ao job ou se um backup antigo não identificar com segurança sua autoria, a UI informa o bloqueio e não declara exclusão concluída. As mesmas operações estão nas ferramentas MCP `local_cancel` e `local_delete`, ambas com `job_id`.

`ACTIVE` indica evento ou uso de recursos recente; `WAITING_MODEL` indica resposta do Ollama pendente; `STALLED_SUSPECTED` indica longa espera sem atividade observável; `STALLED` indica heartbeat/eventos atrasados; `ORPHANED` indica runner ausente; `TERMINAL_NOT_PROPAGATED` indica artefato final persistido antes de atualizar o estado. GPU não mensurável impede certeza sobre uma espera longa; o diagnóstico explicita esse limite. `local_status` fornece o mesmo diagnóstico sem abrir o navegador e reconcilia um job órfão. O runner chama `codex queue` assim que termina, sem polling do supervisor; o monitor e a tarefa agendada verificam somente anomalias. A recuperação registra o estado Git e não apaga arquivos parciais. O monitor usa `127.0.0.1:49767`, ou `127.0.0.1:49768` se a primeira porta estiver ocupada; ambas ocupadas exigem liberar uma delas. A tarefa agendada usa Windows Script Host para iniciar o watchdog sem console visível.

Uma chamada rejeitada duas vezes não deve consumir todos os ciclos: o Worker bloqueia apenas aquela combinação de ferramenta e argumentos, registra o motivo e tenta outra forma permitida. Quando o contrato precisa de acesso maior, ele deve indicar ao supervisor o acesso exato em `NEEDS_SUPERVISOR`. A prova de edição compara também o conteúdo dos arquivos novos ainda não rastreados pelo Git; não exige `git add`.

Em modo de escrita persistente, o Worker valida e registra cada unidade funcional autônoma com `git_commit_unit(message, paths)`, restrita aos caminhos alterados pelo próprio job e limpos no início. Arquivos já modificados antes do job, repositórios aninhados e validações ainda falhas impedem o commit. O supervisor confere o resultado e tenta o push antes da próxima unidade; uma FT grande deve ser delegada em segmentos menores para não acumular várias unidades completas sem commit.

Cada pedido, estado, log e resultado fica em `jobs/<job_id>` exclusivo. A limpeza automática, a cada seis horas, mantém jobs terminais entregues por até 90 dias e limita esse histórico a 500 jobs e 512 MiB; remove os mais antigos quando algum limite é excedido. O log operacional de cada job é compactado ao atingir 2 MiB, preservando o evento de compactação e a cauda recente de 1 MiB; resultado e estado continuam separados. Jobs ativos ou com entrega pendente/ambígua nunca são apagados automaticamente. Ao chegar a 1000 jobs totais, o sistema tenta limpar os elegíveis e impede novos jobs com diagnóstico se o teto persistir. Configure antes de iniciar os processos por `LOCAL_WORKER_HISTORY_DAYS`, `LOCAL_WORKER_HISTORY_MAX_JOBS`, `LOCAL_WORKER_HISTORY_MAX_BYTES` e `LOCAL_WORKER_HISTORY_MAX_TOTAL_JOBS`. A limpeza registra contagem e erros em `history-cleanup.json` e não lê arquivos pessoais.

Para conferir afirmações sobre commits, use os campos `ahead` e `behind` da seção `ESTADO GIT DETERMINÍSTICO` retornada por `git_status`. Uma linha de arquivo modificado significa alteração no working tree; não demonstra commit não enviado.

Em tarefas de escrita, o Worker recebe avisos de orçamento de ciclos e deixa de fazer listagens amplas após metade deles sem alteração. O padrão de 40 ciclos é teto técnico configurável por `LOCAL_WORKER_MAX_STEPS`, não limite de tempo; ele protege contra loops e esgotamento do contexto. Chamadas recusadas repetidamente param antes desse teto. Se uma tarefa produtiva não couber na janela, o supervisor deve segmentá-la preservando evidências, em vez de elevar o teto sem medir recursos e qualidade. A falha é `WORKER_INCOMPLETE`, acompanhada de contagens. Um limite de uso do Codex Desktop pode impedir que uma mensagem já enfileirada produza turno naquele momento: confira o estado da entrega e retome após a liberação da conta.

### Compactação segura de contexto

Para atualizar enquanto houver um job ativo, use `pwsh -NoProfile -File .\src\install.ps1 -SkipPrerequisites -SkipModel -WaitForIdle`. A opção aguarda eventos locais de estado e instala quando o job termina; não cancela o Worker, não usa inferência paga e não impõe prazo ao job. A verificação gratuita de recuperação de evento perdido ocorre no máximo a cada minuto. Sem a opção, a instalação continua recusando atualização durante execução.

Em falhas, consulte `error_kind` de `local_result`, `error.txt` e `git-status.txt` no diretório do job. `CONTEXT_CAPACITY` significa que o contexto restante não pôde ser reduzido com segurança; não é evidência de defeito do hardware. O estado Git é coletado também em falhas, e qualquer indisponibilidade de coleta aparece explicitamente. Jobs anteriores à atualização conservam seus artefatos originais.

O Ollama aceita histórico enviado a cada `/api/chat` e `num_ctx` por requisição. O Worker conserva literalmente regras e objetivo originais; antes de pressão crítica de contexto, RAM ou VRAM, arquiva mensagens antigas em `jobs/<job_id>/context/cNNNN.json`, verifica o SHA-256 e só então mantém no prompt um índice recuperável e as mensagens recentes. `context_recall` devolve trechos exatos desse arquivo quando o Worker precisar de decisão ou evidência anterior. O histórico arquivado integra a retenção e a exclusão do respectivo job. O pedido envia `truncate:false` e `shift:false` para impedir descarte implícito pelo Ollama. Se não houver redução segura, o job registra a limitação e preserva o histórico; contexto grande demais gera `WORKER_INCOMPLETE` explícito.

Configure a janela inicial por `-ModelContextTokens` no instalador, `LOCAL_WORKER_CONTEXT_TOKENS` ou `context_tokens` no `config.json` instalado (padrão: 32768) e o piso por `LOCAL_WORKER_MIN_CONTEXT_TOKENS` ou `min_context_tokens` (padrão: 8192). A estimativa dispara em 68% da janela; ajuste o gatilho por `LOCAL_WORKER_CONTEXT_TRIGGER_FRACTION` (maior que 0,56 e até 0,8). RAM e VRAM disparam ao se aproximarem a 1 GiB e 512 MiB das reservas; configure as margens por `LOCAL_WORKER_CONTEXT_RAM_MARGIN_BYTES` e `LOCAL_WORKER_CONTEXT_VRAM_MARGIN_MIB`. O mecanismo exige redução mínima de 512 tokens estimados por checkpoint e reduz progressivamente a quantidade de mensagens recentes quando necessário. O alvo de 56% é uma preferência, não motivo para rejeitar economia útil. Não há teto cumulativo de checkpoints produtivos. Evidência recém-reidratada permanece até a próxima inferência. Uma recusa explícita de contexto permite até duas recuperações na mesma chamada, somente após redução comprovada; base irredutível gera `WORKER_INCOMPLETE: CONTEXT_CAPACITY`. Só reduz `num_ctx` se o prompt couber com margem. A seção de diagnóstico mostra janela ativa e contagem; a timeline mostra motivo, estimativa antes/depois, medições de memória, estratégia e tokens observados. Essas medições podem incluir outros processos e não demonstram economia exclusiva do Worker. O Ollama atual também oferece compactação na API Responses, mas ela não é intercambiável com o histórico e as ferramentas de `/api/chat`; este instalador usa checkpoints próprios verificáveis sem mudar o protocolo do agente.

Quando a unidade de implementação tem arquivos-alvo definidos, passe caminhos relativos em `required_change_paths` junto de `expect_changes: true`. Inclua o artefato funcional, não somente um arquivo de estado. Exemplo fictício: `required_change_paths: ["scripts/verificar.py", "scripts/testar_verificar.py"]`. O Worker só pode concluir após alterar efetivamente cada alvo; executar testes ou editar outro arquivo não substitui essa prova. Testes falhos devolvem `stdout` e `stderr` limitados ao Worker e bloqueiam `COMPLETED` até nova execução bem-sucedida do mesmo comando. O transporte do Ollama respeita o prazo configurado do job, inclusive quando a geração de resposta demora mais de cinco minutos.

## 4. Registrar o watchdog

O watchdog verifica silenciosamente dados/jobs e anomalias a cada 2 minutos por padrão; logon não autoriza abrir interfaces ou retomar conversas. Callbacks exigem vínculo U6C válido. A conclusão normal notifica o chat diretamente; esse intervalo não impõe espera ao job nem consome tokens do supervisor. Use os mesmos caminhos da instalação:

```powershell
& (Join-Path $Source 'src/localworker/register-watchdog.ps1') -Target $WorkerHome -NodePath $NodeExe
Get-ScheduledTask -TaskName 'CodexLocalWorkerWatchdog' | Select-Object TaskName,State
```

O registro usa `src/localworker/watchdog-launch.vbs.template`, substituindo os dois marcadores por paths descobertos e escapados; não edite o `.vbs` instalado:

```vbscript
Set shell = CreateObject("WScript.Shell")
shell.Run Chr(34) & "__NODE_EXECUTABLE__" & Chr(34) & " " & Chr(34) & "__WATCHDOG_SCRIPT__" & Chr(34), 0, True
```

O script aceita uma tarefa já existente quando ela aponta ao mesmo destino. Para atualizar uma instalação, **sem job ativo**, após revisar a nova fonte e os backups, execute:

```powershell
& (Join-Path $Source 'src/localworker/update-installed.ps1') -Target $WorkerHome -NodePath $NodeExe -CodexCommand $CodexExe -CodexConfig $CodexConfig -MaintenanceRepo $Source
```

### Como acompanhar o espaço em disco

Abra **Recursos do computador** no monitor e expanda **Detalhes do armazenamento**. O saldo livre é do volume em que o Worker está instalado. A inspeção separa o uso e a reserva do Windows, os tamanhos lógicos das bases do Grype no Trunk do usuário e o último total de jobs entregues medido pela retenção. Um valor indisponível não equivale a zero.

O servidor e o watchdog conferem o saldo sem consultar modelos. A primeira execução do dia faz a inspeção detalhada. Uma queda de 2 GiB, recuperação equivalente ou mudança de faixa antecipa a inspeção, com 30 minutos de intervalo entre inspeções extras. As últimas 32 leituras detalhadas ficam no arquivo local `disk-health.json` da instalação. O painel continua mostrando o saldo atual mesmo se o histórico falhar.

Abaixo de 8 GiB, adie downloads grandes. Abaixo de 2 GiB, priorize liberar espaço. Compare as variações de uso e reserva antes de atribuir a queda a um programa. O aviso de 24 horas identifica downloads antigos pela data da última escrita. Verifique se há atualização ativa antes de intervir. O monitor não remove esses dados. Nesta fonte, o Trunk limita a concorrência do Grype a uma execução por agendador. Outros projetos mantêm as próprias configurações.

## 5. Descoberta e atualização da governança

O instalador publica uma única distribuição de papéis no perfil Codex, em `governance/jcempro-agents/<revisão>`. A revisão e os hashes estão em `localworker/governance.lock.json`. A instalação usa a distribuição oficial disponível na árvore de origem ou baixa os mesmos arquivos do commit fixado no GitHub. A primeira instalação de um pacote isolado requer acesso ao GitHub. Uma instalação íntegra existente funciona offline.

Para migrar somente o ponto de entrada do Supervisor, execute `src/install.ps1 -GlobalRulesOnly -CodexHome <perfil>`. O instalador conserva texto pessoal e backup, respeita a precedência de `AGENTS.override.md` e substitui o bloco gerido antigo. Uma atualização completa também vincula o Worker ao mesmo diretório no seu `config.json`. Se a validação indicar arquivo ausente ou hash divergente, restaure a distribuição oficial da revisão indicada e repita a operação.

## 6. Identificação na execução

Para despachar em um chat novo, use o MCP nativo com o ID da conversa obtido do cliente e a raiz em que ela trabalha. O provedor valida a origem do pedido a cada chamada. A pasta do consumidor permanece sob a governança daquele repositório. Nenhum cadastro da pasta, vínculo manual ou alteração de hook é necessário. Se o cliente já entregou os módulos oficiais, aplique-os diretamente. O comando `--load` requer um lançamento fornecido pelo anfitrião no descritor 3. Executá-lo em um terminal comum não verifica o que o Desktop entregou.

O arquivo global indica como localizar o seletor. O anfitrião fornece a atribuição vinculada à execução e ao alvo. Sem vínculo válido, a especialização fica suspensa. O runner usa os IDs da conversa e do job aceito para obter os módulos do Worker. O agente soberano carrega zero módulos de integração. As regras próprias de cada repositório permanecem no alvo.

Para ativar a verificação do repasse no Desktop, acrescente `-InstallHandoffHook` à instalação do Worker e revise o novo `Stop` em **Settings → Hooks**. O instalador preserva os demais hooks. O encerramento com job delegado exige que o Supervisor confira o resultado anterior e todas as pendências, envie `handoff` em `local_analyze` e reproduza `handoff.final_message` na resposta final. Use `previous: null` no primeiro despacho. Nas retomadas, preencha `previous.action`, `result`, `status` e `remaining`. Para o novo despacho, forneça `goal`, `objective`, `action`, `unit_pending` e `global_pending`. As listas discriminam, respectivamente, o saldo anterior, os próximos passos da unidade e os passos restantes do objetivo global.

Se faltar o contexto no recibo, envie `job_id`, `thread_id` e `handoff` por `local_status` no mesmo turno. O aviso recuperado usa o endereço vigente do monitor. Depois de uma mensagem incompleta o hook solicita uma correção. Se ela também falhar, o cliente informa que o repasse ficou sem aceite. Um erro no painel exige recuperar o monitor e verificar o mesmo job. Preserve links de acesso apenas no chat de destino.

No Codex Desktop, a designação explícita pode ser feita por um hook `SessionStart` do perfil. Obtenha o UUID da conversa e a raiz física no cliente. Com o Worker instalado, use seu `governance.mjs` estável, que descobre a revisão por `config.json`. No exemplo de `config.toml` abaixo, substitua o executável, o carregador, o UUID e a raiz pelos valores reais. Use caminhos absolutos. Para caminhos com espaços, aplique a sintaxe de citação do shell configurado.

```toml
[[hooks.SessionStart]]
matcher = "^(startup|resume|clear|compact)$"

[[hooks.SessionStart.hooks]]
type = "command"
command = 'C:/Node/node.exe "C:/perfil/worker/governance.mjs" --session-start "UUID-DA-CONVERSA" "C:/projetos/alvo"'
additionalContextLimit = 0
```

Na instalação `-GlobalRulesOnly`, use o `loader` devolvido pelo instalador e acrescente `governance_dir` como último argumento, entre aspas. Ao atualizar essa instalação, confira os dois caminhos e revise a confiança do hook no cliente. O Codex entrega ao adaptador o evento da sessão; o hook entrega os módulos oficiais no contexto de desenvolvimento somente para a conversa e a raiz designadas. Forks e outras conversas ficam fora dessa designação. A confirmação de uso exige um evento real aceito pelo cliente. A rota por descritor 3 permanece disponível a anfitriões que forneçam o lançamento diretamente. [Contrato de hooks do Codex](https://learn.chatgpt.com/docs/hooks)

## 7. Validar operação e preservar o Git

Reinicie o Codex Desktop e confirme o MCP nas configurações. Em um chat de repositório autorizado, o supervisor deve obter o `thread_id` **desse chat**, conferir o diretório da conversa e iniciar `local_analyze` uma vez. O MCP recusa um ID ausente, arquivado ou de outro diretório antes da inferência. O modo padrão é `read-only`; `write` só deve ser solicitado se o usuário autorizou alterações. Em implementação obrigatória, use `expect_changes: true`. Depois de `RUNNING`, não faça polling. Ao concluir, `codex queue` entrega uma mensagem ao chat de origem; o supervisor chama `local_result` uma única vez e revisa o resultado. O CLI e o Desktop precisam usar o mesmo `$CodexHome`. A entrega localiza novamente `codex.exe` em cada conclusão, pois o Desktop pode trocar o caminho do executável ao atualizar.

Em `write`, o Worker pode criar e editar texto, consultar SHA-256 (`file_info`), mover arquivos sem sobrescrever destinos e remover arquivos com cópia em `$WorkerHome\recovery`. Essas operações são confinadas ao repositório e não atravessam links. O Worker recebe `AGENTS.md` e as extensões presentes em `agents.local.md` e `.ia.rules/agents.local.md` do alvo; deve carregar as Skills, scripts, hooks e Subagents pertinentes às rotas aplicáveis, respeitando gatilhos e precedência. O subagente embutido (`delegate_readonly_subagent`) auxilia em investigação independente, sem escrita, rede ou nova delegação. `run_command` aceita apenas comandos delimitados de Node/npm/Git; hooks Git aplicáveis são executados pelo próprio Git no commit. Para um script ou comando adicional necessário, o supervisor pode fornecer `authorized_commands` na chamada `local_analyze`: cada item contém `id`, `description`, `program` (**caminho absoluto do executável**), `args` e opcional `timeout_ms` (até 300000). O Worker escolhe apenas o `id`; programa e argumentos são os valores **exatos** aprovados na chamada, executados sem shell livre. No modo de leitura, a lista aceita somente comandos explicitamente autorizados como `read-only`. Se um mecanismo obrigatório não couber nessa autoridade, o Worker informa o comando/acesso exato ao supervisor, sem fingir cumprimento. Não inclua credenciais nos argumentos nem autorize comandos destrutivos sem proteção/recuperação.

Para validar em um repositório de trabalho autorizado, anote `git -C <CAMINHO_REAL_DO_REPOSITORIO> status --short --branch` antes e depois. Preserve qualquer alteração local preexistente. Confirme o fluxo real no Desktop com uma tarefa curta e verificável; a confirmação inclui novo turno no mesmo chat e consulta única a `local_result`.

Para validar a preferência automática, formule a tarefa normalmente, sem mencionar o Worker, e confira se o supervisor inicia `local_analyze` quando ela for adequada.

Cada job persiste em `$WorkerHome\jobs\<job_id>`: `state.json`, `request.json`, `result.md` ou `error.txt`, `delivery.json`, `worker.log` e `runner-stderr.log`. O último guarda diagnóstico de falha inesperada do processo, sem depender da UI. Exclusões feitas pela ferramenta `delete_file` deixam uma cópia recuperável em `$WorkerHome\recovery`; preserve-a até validar o resultado. `latency.json` guarda até 100 durações concluídas e sua média. Uma falha em `/api/chat` registra fase, tentativa e cadeia de causas; erros transitórios são repetidos em até quatro tentativas. Se `delivery.json` indicar `AMBIGUOUS`, confira o chat antes de qualquer reenvio, para evitar duplicação.

## Estado instalado gerado

<!-- LOCALWORKER_GENERATED_START -->
Gerado por `node scripts/sync-src.mjs --write` a partir dos artefatos testados. Os SHA-256 permitem conferir a distribuição sem caminhos locais.

Configuração padrão: modelo `qwen3-coder-next-32k`; Ollama `http://127.0.0.1:11434`; `timeout_ms=0` (sem teto temporal total); teto de 40 ciclos por job (configurável); 4 tentativas transitórias.

| Artefato portável | SHA-256 |
| --- | --- |
| `src/supervisor/continuity.mts` | `890f9d82c18f3b158285526683027d1b3ea879934f8345fcc03c52344dcc5f2b` |
| `src/supervisor/continuity.mjs` | `245d7a3fb2a336eb699bbd393dbca7838960c9dbef10fc9e0d73de6f4e136c66` |
| `src/supervisor/continuity.ps1` | `8d94c3829c8bf9e5452d2231282479583802fb68038af1697897faefdf81910d` |
| `src/supervisor/core.mts` | `08aa52f224acdfa92206f0f5792a600be79debae7a3c7034cf680167bf352769` |
| `src/supervisor/core.mjs` | `95a30716e050eaae40fa2dec77e06c29bdbadf762f36dd4d2aedfb6a88b61ed9` |
| `src/supervisor/identity.mts` | `2135401a2cf81900075a50d90ccec7144bb70dfb28b5d0da208d8048b373af1d` |
| `src/supervisor/identity.mjs` | `587ae47d55977144c3375dae527aff7f8f700bc7f934be0c3d95e752e36159ff` |
| `src/supervisor/rpc.mts` | `8cc5b9e550bf068a60d7383a9fb46894cc13ec8c2503b8b3601e3049c6b39709` |
| `src/supervisor/rpc.mjs` | `6745f678c8c2c629c9cc27f42f0a162ad26b7608310a84a7676924d6dbe23fe0` |
| `src/supervisor/receipts.mts` | `79911dc3009644aae2a09281007058125fac29076a3f4e63a890b3ded013849a` |
| `src/supervisor/receipts.mjs` | `41603547ac45e2ff10fcc80dbb855bb251a695dd66bbd939fb5bb6cdd08bcba1` |
| `src/supervisor/run.mts` | `77970dd36e616a1d046bf29846edb6579894a876e45908b1f8854369a524973f` |
| `src/supervisor/run.mjs` | `937e8c1ca0662429c416646f9628c997e6f05a16957466912f0c872020e93666` |
| `src/supervisor/platform.ps1` | `082c6caa7fb9292fa8cbb11d9d9583ce2bf8db167f97106aaebfd91bed3bdd46` |
| `src/supervisor/install.ps1` | `3d1a2a5153461493a9ef89d101077c17116e9aa7e3371217c9b74048fe3464d8` |
| `src/supervisor/README.md` | `7f376d3de7acbf7ee5a7be3899d8be4f093e35b9f30e8e30a3caef21ec40296c` |
| `src/localworker/AGENTS.md` | `6a27d457247aeb78c2a0f05e481d81c3dbdff490e5b453ee62fed8d2da0f7adb` |
| `src/localworker/governance.mjs` | `e4af6dc91011548f05e417ec479e8d4d896a83883cab5445d28ab4a1929da705` |
| `src/localworker/governance.lock.json` | `25b7cac5528e1c444d1da645d98bb289f61010b506d56bdafbf9a13e034688dd` |
| `src/localworker/install-governance.ps1` | `df9fa1d5b7847ec717e4e1ba0766bb85a822be04e65df1b659d5ba4d1d71f781` |
| `src/localworker/config.json` | `642a741b3fdb62c505dfe31fcb580919b6c577688e3b497929f26b936d96634f` |
| `src/localworker/package.json` | `4c75aca3fdd2850e9e3c73ed0e4e42f9636fabff777db72c83ffb3d556adf452` |
| `src/localworker/package-lock.json` | `55e70aca5313cf73e19f790bc0b030357b31d9d9453e7613d0fc4c9c6a2f868d` |
| `src/localworker/server.mts` | `a29bbd0794583786a8b9dfccb53a308913da7e5eb66bccc8698ccb21ed059e09` |
| `src/localworker/server.mjs` | `de8d287cf556946fce9414f657353935558bd94f6e6c7862e117b08c2e9dc9fb` |
| `src/localworker/handoff.mts` | `4442330421579a1b45c84d362c9845d8f0af0a9911805ef1caae005144882a67` |
| `src/localworker/handoff.mjs` | `7fb0912284a28d9cd9b40145e830fc7057b358373560271c1b11562e646815e9` |
| `src/localworker/response-contract.mts` | `27bc1ffbf52e32b5758e30922aa400f6e15480db8f50adfc937f770ad226c19e` |
| `src/localworker/response-contract.mjs` | `17457d13030387d9413523fe40179197e08c6cd9e1133da4ccd4e3604791e1ab` |
| `src/localworker/supervisor-review.mts` | `3293b645f10bc9270fe5b01ff69b315a72a20a8fce7024c462b3b230209b1d89` |
| `src/localworker/supervisor-review.mjs` | `53210647454bd3b062f1425749ee19054cd9ede5cdcb2446410cf8fc55988576` |
| `src/localworker/delegation-policy.mts` | `8c6b87f4a57717d384efe093eabe5212df75b794a3e4e812ec3f310256fdcbe1` |
| `src/localworker/delegation-policy.mjs` | `4d499d6ab6bd06cc8590fb93cfc4f092e169b4480d5b538249054ffd1bee90c3` |
| `src/localworker/continuity.mts` | `890f9d82c18f3b158285526683027d1b3ea879934f8345fcc03c52344dcc5f2b` |
| `src/localworker/continuity.mjs` | `245d7a3fb2a336eb699bbd393dbca7838960c9dbef10fc9e0d73de6f4e136c66` |
| `src/localworker/continuity.ps1` | `8d94c3829c8bf9e5452d2231282479583802fb68038af1697897faefdf81910d` |
| `src/localworker/thread-check.mjs` | `83683a14a1f451f20d2761eac851522241e870366b1b25be2582ccfeacddbb79` |
| `src/localworker/job-store.mjs` | `e4e3dc9ae8fd832396de33b79abf5e0698f75bf7871cad99c7f9b6dde38abb2d` |
| `src/localworker/operational-memory.mjs` | `48cb0b3bd2b7567f6155ce7382e6db3c4993a41748e0dee05c1e9f2828ec4057` |
| `src/localworker/queue-page.mjs` | `4470e5345ef2f72ff3261cb7f0cbe6ff490f973e178e64c4a1bc0c5191f14966` |
| `src/localworker/serial-queue.mjs` | `df135122833fe62317565a9b087679db67c90ca81e06356d3cf171282f4f70b2` |
| `src/localworker/job-control.mjs` | `43da7a898745f49f3103d09bcc1c8e9b31642f58576af7d2b7692ba919bf0c29` |
| `src/localworker/context-manager.mjs` | `14b6725f5a7cfd8e0496c3a3878a04075a3f5cf7d5515e88bf7a6b53e42904e5` |
| `src/localworker/progress-guard.mjs` | `8d127ab9947545f79c435a06f0147ac6f813b195d417db93fdce1ac42a99b1bb` |
| `src/localworker/worker-core.mts` | `e1cb7f7d7d1383d8dfc005303f55b2d2073b7d355f2fb1991f0243620748966e` |
| `src/localworker/worker-core.mjs` | `447cc34c7ee8edf4f05db385df4820a318af92ea45c6d7b8382d548228c1b7eb` |
| `src/localworker/evidence-rendering.mts` | `0e8e1e9ed1dc1a588dbb6fb934a68310796d3db3fb9581673ef47e5430e84299` |
| `src/localworker/evidence-rendering.mjs` | `559dc055951dfd85fab06fca72c52f320827f1f2642192092658ec809b3b37c8` |
| `src/localworker/worker-runner.mjs` | `96d23780ec13a7d2c6caf79e2bf67af7bf778043926af1f78718b02e26661f55` |
| `src/localworker/delivery.mts` | `204263a5b40b321619e105efb9b9e960ba9f147efa1bb8e1a9d6ae29c9858ff6` |
| `src/localworker/delivery.mjs` | `72d62855e2c5d8e10f9dac23f099ce52fe3bbc8dfe178341e11f65d51cc2b1b3` |
| `src/localworker/receipts.mjs` | `41603547ac45e2ff10fcc80dbb855bb251a695dd66bbd939fb5bb6cdd08bcba1` |
| `src/localworker/disk-health.mts` | `b989d7e404ad394b8eb8a43aaba626040a892470cf5f8db55cfbcfc7aa6c1819` |
| `src/localworker/disk-health.mjs` | `df381744a0acdc5756d8aebe1d3fde1f48419d343f8daaa4001d9ac936985b18` |
| `src/localworker/watchdog.mjs` | `01b907b5cb7b63afede12aaa9ddd2b6e3381db1289fec650ae60f0fac03d7cbb` |
| `src/localworker/monitor.mjs` | `ae717252f1924fa1ae03eda2b17b45b863da4f21dd2be5152e0103cf9a7a3291` |
| `src/localworker/monitor-page.mjs` | `8fa0ff26506e795724b04a5bc14b11cd5319d6d4ce4edfff415ee70ab3b727e2` |
| `src/localworker/mcp-config.mjs` | `7fa6b853c9eb57b5fc3aa2c7ffeeb95818653874d6498955c98e0711906d1cdb` |
| `src/localworker/mcp-call.mjs` | `2f1e2823a4b05a741997f3b345b0da40303e06ed71747635e14c6edc881fe01e` |
| `src/localworker/notify.ps1` | `013280cd736de251f2e687f61fb3a83bbb6c9ee83a08eeec67cc22b9adef66cc` |
| `src/localworker/install.ps1` | `ef8a0527cd61ceb0d680f3dae2a1e4321d9a299ed5f9e14b34fe7865dc8194ed` |
| `src/localworker/update-installed.ps1` | `f3e873adbd9cf314bb22d16537b329be26727663ec06ca0c991174f1ae783137` |
| `src/localworker/wait-install-window.ps1` | `8e72d3c1a5fb424e441befe969cf1dc1995ad4b62096de8078017dd102f86bdb` |
| `src/localworker/register-watchdog.ps1` | `0096c03844666cf25ae1bddad89fbf4280cb3b5b9805a0d98ecab9f6e4254d28` |
| `src/localworker/watchdog-launch.vbs.template` | `72a8461cf986ef5d4f737a4fdb61348a9f212576930b4530c3df6ac9022bd3f3` |
| `src/install.ps1` | `6bbc85f3c031d1964dbbdcd1b39b59f17846859b6af3b007abef30d17b14d736` |
| `src/agents.supervisor.md` | `866b01d9adc4b38e8c3210cb9063370360af93ce55ff75ce75e80b4cf167b514` |
<!-- LOCALWORKER_GENERATED_END -->

## Modelo, esforço e limite da UI

Continue selecionando GPT Luna, Sol, Astra ou outro modelo disponível e o esforço admitido por ele diretamente no Desktop. A preferência pelo Worker nas instruções globais é independente; não altera o modelo, o esforço nem o catálogo. A [documentação oficial de modelos](https://learn.chatgpt.com/docs/models) descreve o seletor de modelo/esforço, e as [configurações oficiais](https://learn.chatgpt.com/docs/developer-settings) documentam `config.toml` e MCP, mas não uma extensão do catálogo para variantes `GPT 6 Sol + Worker`. Isso exigiria um atributo de sessão `worker_enabled` independente de `model` e `model_reasoning_effort`, e um ID confiável do chat entregue ao MCP. Perfis da CLI e nomes artificiais no catálogo não fornecem essa integração. A instrução global acima é a alternativa nativa atualmente implementada; ela dispensa pedido repetido, embora dependa do cumprimento pelo supervisor.

Fontes: [Codex Desktop no Windows](https://learn.chatgpt.com/docs/windows/windows-app), [MCP no Codex](https://learn.chatgpt.com/docs/extend/mcp?surface=cli), [configuração Codex](https://learn.chatgpt.com/docs/config-file/config-basic), [Ollama no Windows](https://docs.ollama.com/windows) e [Modelfile](https://docs.ollama.com/modelfile).
