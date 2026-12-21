# Correção das falhas de validação e de leitura

## Recorte e evidências locais

Período de 20/12/2026, das 21h20min52s às 22h31min00s UTC−3. Seis jobs iniciados e encerrados no período, em três raízes. A primeira criação ocorreu 367 ms após o início do recorte. Chave para auditoria local pelos 16 primeiros caracteres hexadecimais do SHA-256 do ID do job em UTF-8. Horários de criação e término extraídos de `state.json`. Diagnóstico por `request.json`, `evidence.jsonl`, `error.txt`, `delivery.json` e revisões já registradas em `supervisor-review.json`. Os conteúdos das raízes consumidoras permanecem privados.

| Referência | Horários locais | Q8S | Evidência e efeito |
|---|---|---|---|
| b2212052f9b6de3f | 21h20min52s – 21h29min09s | 3 | 1/10 testes aprovados. Ordem, tipos de entrada e comparação de objetos com protótipos distintos. |
| 200dabf943341aa8 | 21h24min49s – 21h40min56s | 2 | 29 ações, nove compactações, 248.823 tokens de entrada observados e 1.454 gerados. Quatro consultas finais repetidas. NO_PROGRESS sem parecer. |
| 334d3e0e9a1af317 | 21h37min03s – 21h49min00s | 3 | 1/30. Expectativa de código em vez da mensagem de erro e autorreferência inválida. |
| bd630336ee2a66ca | 21h56min22s – 22h00min11s | 5 | 3/5. Histórico duplicado e metadados inválidos tratados incorretamente. |
| f1e27053ec9bcaa7 | 22h11min42s – 22h16min42s | 6 | 4/6. Validação redundante alterou os erros de negócio. |
| 0c44d508ed919f5a | 22h21min43s – 22h28min44s | 6 | 0/1 no teste filtrado. Um dos quatro novos casos usou o alias incorreto. A tentativa antecipada do modelo de chamar o verificador foi recusada, depois o runtime o executou após a edição. |

Um job iniciado antes do corte, 4098b3bb6986e115, terminou às 21h24min50s com Q8S 5 e cobertura parcial de fronteiras. Não integra os seis. Não houve WORKER_INFRA_ERROR nesses seis. Cinco entregas enfileiradas. A primeira ficou pausada por turno mais recente, com revisão registrada. Não há evidência de indisponibilidade do Ollama como causa desses encerramentos. Os tokens observados representam trabalho local, sem atribuição monetária.

## Causas e tratamento

Nas quatro criações, as leituras entregaram 58/58, 56/56, 78/78 e 72/72 linhas respectivamente. O último job de escrita editou um arquivo existente. Os erros de conteúdo vieram das propostas do modelo. O fluxo de validação interrompia qualquer falha de comando obrigatório, inclusive uma asserção local repetível cuja causa podia ser corrigida no alvo. O runtime agora conserva o primeiro diagnóstico e permite uma correção com `edit_file` seguida de nova validação. Exige o mesmo alvo, conteúdo e estado Git, orçamento disponível, verificador local repetível e conjunto identificável de testes. Para alvo existente exige também leitura completa e teste independente. O recibo compara nomes, multiplicidade e totais. A equivalência semântica das asserções continua dependendo da revisão.

Na leitura, a orientação de mudar a estratégia ainda permitia repetir as mesmas ferramentas até o limite de quatro ações sem avanço. Depois de duas consultas sem avanço e satisfeitos os requisitos obrigatórios, o novo fluxo solicita conclusão local sem ferramentas ou registra o impedimento. Uma recuperação de contexto idêntica e ainda ativa recebe referência curta. As guardas de falha e de acesso continuam vigentes.

A validação usa processos reais de Worker, Git e Node em raízes descartáveis, com API Ollama e entrega simuladas. O primeiro ensaio expôs a herança de NODE_TEST_CONTEXT, que fazia um teste Node aninhado sair com zero sem executar os casos. O comando independente agora remove essa variável. A primeira suíte também expôs a ausência de HEAD em repositório recém-criado. A prova estrita de estado Git é exigida para a correção extra. A validação convencional preserva o comportamento anterior.

## Ocorrência adicional durante a publicação

Após o recorte, o job 455bebeb0ef81ad4 iniciado às 22h32min23s com o runtime anterior terminou às 23h32min27s. O arquivo `worker.log` mostra quatro AbortError em `/api/chat` às 22h47min26s, 23h02min26s, 23h17min26s e 23h32min27s. Uma leitura preservada, nenhum efeito de escrita. O Worker encerrou com WORKER_INFRA_ERROR durante a geração da proposta. A solicitação não transmitia partes e cada tentativa era cancelada aos 900 segundos. O registro não permite distinguir uma geração lenta de um serviço sem progresso. Não houve reinício do job. A implementação de origem continua pendente de encaminhamento pelo respectivo Supervisor com a evidência da leitura e a correção de transporte como mudança material.

A criação estruturada agora recebe o fluxo de [mensagens parciais do Ollama](https://docs.ollama.com/capabilities/streaming). Conteúdo renova o prazo de inatividade. O teto agregado e o limite de 32 MiB permanecem. A montagem fica em memória e só passa à gravação após confirmação de término e validação da proposta. Fluxos interrompidos, truncados ou contendo ferramentas não autorizam gravação. Um servidor totalmente silencioso ainda pode esgotar as tentativas.

## Publicação e validação

* Pedido e plano em 2ae5733. Contrato inicial em 2413c4e. Validação e leitura em [372c660](https://github.com/Axiotrel/revezorai/commit/372c660c45265e3409fe6415c62f035589baf445). Transporte e sincronização de consultas Git em [5f2f7c6](https://github.com/Axiotrel/revezorai/commit/5f2f7c6ef8a53ac7c2fc4a16f917ce2aff875564).
* `npm test` com Node v22.21.0, 43 e 4 testes aprovados, zero falhas, mais verificações de progresso, contexto, Supervisor e recibos. Espelhos e documentação consistentes em 65 artefatos. A repetição anterior expôs EBUSY na limpeza de uma raiz descartável. As consultas Git concorrentes agora aguardam todos os processos mesmo se uma falhar. A limpeza do ensaio tolera bloqueios temporários.
* Em `constructor/test-autonomous-recovery.mjs`, o encerramento do runner no pedido de correção preservou o primeiro teste e a criação. Uma única entrega após a nova validação. Cobertos TAP, spec, teste filtrado, comando não repetível, edição concorrente, reversão integral, segunda falha, troca de teste e síntese com e sem prova suficiente. A geração simulada de seis segundos com janela de cinco segundos usou uma única chamada. O JSON completo sem término do fluxo não gravou o alvo. A suíte inclui a regressão de três chats e três projetos isolados sem inferência paga.
* A instalação inicial aguardou por evento local enquanto a distribuição recebia o segundo ajuste. O hash do núcleo já correspondia a 5f2f7c6 enquanto o primeiro recibo indicava 372c660. A confirmação final exige comparar o recibo da última revisão com os arquivos efetivamente instalados.
* Limites da prova. Os testes não medem a qualidade de futuras propostas do modelo real. Não houve reprocessamento dos jobs, alteração em raízes consumidoras ou nova avaliação dos retornos históricos. Não há comprovação de que as solicitações originais dos consumidores estejam resolvidas.

## Fila e interface

O complemento do pedido foi confirmado para os chats de SiteMath, Blog e FormulaKit. Nenhum chat é acionado pelos testes. A retomada explícita solicitada é posterior ao push e à confirmação da instalação.

Na captura, b2e9f98211144991 foi recebido às 22h41min26,381s e iniciou às 23h32min35,763s. A espera de 51min09,382s terminou 8,496s após a falha da operação anterior. A indicação de 5min48s era tempo de execução. O sinal do executor constava às 23h40min35s. Não há prova de morte do processo na captura. O sinal de vida isolado também não comprova que o modelo fazia progresso. Os outros dois pedidos ainda aguardavam a reserva. O agendador do Windows tinha intervalo de dois minutos, último resultado zero e nenhum disparo perdido no momento da inspeção.

* A lista usava o instante de criação sob o título de início e duração calculada com referências diferentes conforme o estado. Agora entrada, início, espera e execução são distintos. A lista informa ausência de processo, sinal atrasado, transmissão e falta de progresso. A consulta de tela tem limite de tempo e avisa sobre dados vencidos.
* O serviço consultava interface, registro e entregas antes de promover o próximo. A reserva ativa passa pela recuperação e promoção antes dessas operações. Um PID comprovadamente ausente não exige atraso adicional. O encerramento de processo vivo continua exigindo carência e identidade confirmada. O caminho sem ponto seguro de retorno reconfere a reserva sob trava e preserva os efeitos.
* O fluxo incremental também cobre consultas e chamadas de ferramentas. Sinais de conteúdo são registrados com intervalo mínimo de 15 segundos, sem texto parcial. O tempo de recuperação entre chamadas não reduz a janela de transporte. O teto global continua vigente. Duas tentativas consecutivas sem conteúdo até o prazo encerram a unidade, mesmo com o executor emitindo sinais de vida. Um resultado parcial não executa ferramentas.
* Validação final com `npm test` em 46 e 4 testes, zero falhas, mais as verificações complementares. `node localworker/test-monitor-view.mjs` reproduziu os horários da captura e a indicação de processo ausente no DOM simulado. A recuperação com dois reconciliadores concorrentes retomou um checkpoint após kill com sinal recente. A morte durante uma escrita resultou em uma única escrita e promoção do próximo chat em outra raiz sem abrir o monitor. O ensaio de serviço silencioso encerrou em duas tentativas das quatro configuradas. A suíte inclui congelamento real do executor isolado, interrupção do monitor e recuperação de resultado pendente.

### Resultado observado e instalação

O job b2e9f98211144991 terminou às 00h19min14s de 21/12/2026 com WORKER_INCOMPLETE por limite de 40 ciclos. Houve 36 ações concluídas e quatro com falha. Uma alteração foi preservada. A validação falhou e a exploração seguinte não resolveu o problema. O registro não indica cancelamento HTTP ou recuperação de processo nesse caso. Houve promoção do próximo trabalho.

A revisão [a8cf401](https://github.com/Axiotrel/revezorai/commit/a8cf40149b3510c43ae8fcf2bb47094ba2402d6d) publicou monitor, sinais do Ollama e recuperação da fila. O instalador antigo recusou a confirmação quando a referência Git mudou durante a espera. A instalação definitiva foi feita pelo agendador independente da revisão [dc93acf](https://github.com/Axiotrel/revezorai/commit/dc93acf886aae9d1e63ed8a9a9f393f422733028). Recibo, verificações e limitações em [FT-ESPERA-MANUTENCAO](../FT-ESPERA-MANUTENCAO/validacao.md).
