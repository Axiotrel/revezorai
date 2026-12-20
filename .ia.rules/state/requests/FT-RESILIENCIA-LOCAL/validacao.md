# Diagnóstico e validação de FT-RESILIENCIA-LOCAL

O [inventário](inventario.md) fixa o corte antes das intervenções. [Diagnósticos](diagnosticos.csv) liga 94 referências ao mesmo identificador de [execuções](execucoes.csv). Foram 79 falhas, 14 conclusões abaixo de 7 e uma falha posterior ao corte, b8e6fe2f2897f1db. A coluna de indício registra a evidência mais específica recuperável da revisão ou do erro. Cada referência herda do grupo abaixo o tratamento e o limite da validação. Indícios sem reprodução independente continuam abertos.

| Grupo | Impacto e tratamento | Evidência e saldo |
| --- | --- | --- |
| SERVICO · 5 | Quedas de processo, API recusada e saída vazia encerravam operações sem contingência. b00e758 restaura o estado entre etapas sob a mesma reserva, limita esperas e tenta restabelecer a API local. | test-autonomous-recovery e test-ollama-restart-live. A origem externa das mortes históricas permanece desconhecida. |
| COMPOSICAO · 14 | O primeiro trecho gravado podia acionar o teste antes de integrar o restante. 16de6f1 permite compor trechos não ambíguos do mesmo original e verificar o conjunto antes de uma gravação. | Teste de importação e uso com segunda alteração inválida seguida de correção. A ferramenta preservou o original na recusa e só houve um verificador. O uso da ferramenta e a adequação semântica nos 14 casos ainda precisam de ensaio no consumidor. |
| EXECUCAO · 21 | Falha de comando, dependência, formato ou pré-condição. Conservar o bloqueio e o recibo do comando. | A sequência e as alterações prévias ficam protegidas contra repetição cega. Dependências e comandos de cada origem exigem correção e repetição controlada no respectivo projeto. |
| CONTRATO · 22 | Implementações incompatíveis com os testes específicos. | O verificador bloqueou o aceite. Permanecem pendentes a correção de domínio e o reteste isolado no consumidor. |
| QUALIDADE · 14 | Aceite técnico sem comprovação semântica suficiente. | Avaliação posterior identificou o desvio. Exigir ensaio independente do comportamento apontado antes de atribuir aceite. |
| PROGRESSO · 18 | Falta de avanço, tentativas vetadas, recorrência ou requisito incompatível com operação sem mudanças. | Guardas de contexto, de progresso e de autorização mantidas. A orientação e a delimitação do alvo reduzem a superfície do erro. Não há medida pareada da redução nem retomada automática de pedidos recusados. |

## Verificações do próprio diagnóstico

Três trabalhos do Localworker foram registrados após o corte. As referências seguem o mesmo método do inventário.

* fd14bc13354ac2dc recebeu medidas agregadas. Conferiu as 79 falhas e 12 pausas, errou uma porcentagem e inferiu recuperações e pendências sem base. Revisão 4/10. Inferências descartadas.
* 58090f3be3e5fed0 comprovou a leitura de recusas.csv e indicou as duas maiores frequências. Atribuiu 42 chamadas a 40 registros, contando HANDOFF_TURN também em cancelamento. Revisão 5/10.
* 49866e14edf77454 executou `node constructor/verify-resilience-audit.mjs` pelo próprio Worker com exit_code 0, sem inferência. Validou 283 referências únicas, o conjunto exato dos 94 diagnósticos e as 40 recusas, com 25 despachos, cinco cancelamentos, duas consultas de estado e oito revisões. Revisão 10/10. O teste verifica a consistência interna do recorte publicado. Para reconstruir a origem são necessários os arquivos privados descritos no inventário.

## Incidentes na implantação

* A primeira implantação de b00e758 encontrou violação de compartilhamento de arquivo durante troca de estado no Windows. 7e3a8a9 permite leitura compartilhada com rename e trata os erros transitórios 32 e 33 até o prazo. A cópia de recuperação dos Supervisores também passou a incluir memória operacional, fila e página da fila. A implantação de 16de6f1 aguardou o evento local de término de 58090f3be3e5fed0 e atualizou os dois Supervisores.
* O runner congelado entre a conclusão persistida e o recibo Git podia bloquear a reserva sem checkpoint. 40eacb8 confere a identidade, encerra o runner travado e recupera primeiro o resultado. Teste com comando Node real, congelamento do processo e um único byte de efeito. Sem prova do término de uma ação, preservar o efeito e falhar de forma explícita.
* Durante a atualização, o leitor MCP anterior falhou ao acessar uma categoria nova em failures_v1. 9052123 migra os detalhes em transação e mantém o vocabulário da versão anterior na tabela base. Após o upgrade, 351 ocorrências, 22 com detalhes, e local_monitor voltou a responder no provedor aberto. Teste com conexão legada mantida aberta e registro fora da retenção.

## Recuperação e limites

`npm test` em 9052123 passou com 29 testes, 65 artefatos e verificações adicionais de contexto, progresso, continuidade e recibos. A fila SQLite, os runners, o Git e os comandos são reais em diretórios descartáveis. O ensaio de interrupção repetida confere mensagens, contagem de ferramentas, data da escrita e entrega única. Há cenários de travamento da API, monitor congelado e encerrado, duas mortes sucessivas do runner, checkpoint divergente, resposta vazia, comando em trânsito e resultado terminal persistido. Os testes aceleram o vencimento do heartbeat. A inferência HTTP e a interação com o Desktop usam substitutos controlados nesses testes.

O ensaio optativo `LOCAL_TEST_OLLAMA_RESTART=1` com `node --test constructor/test-ollama-restart-live.mjs` iniciou o Ollama 0.40.25 três vezes na porta privada, com dois encerramentos entre ciclos e verificação de versão. A primeira janela de inicialização foi insuficiente. O prazo de prontidão foi ampliado para até 120 s dentro do orçamento da chamada. O ensaio aprovado durou 85,48 s. Não usou o serviço de terceiros nem uma inferência em produção. O ensaio de transporte e espera sob compartilhamento exclusivo passou em Windows PowerShell 5.1 e PowerShell 7.7.

Não há serviço de monitoramento por modelo pago. Eventos de arquivo, tarefa local, heartbeat, fila e recibos fazem a reconciliação. Os testes não demonstram restauração universal de processos externos, operações anteriores à criação de checkpoints, falhas arbitrárias durante efeitos, custo financeiro ou satisfação do usuário. Não foram reexecutados trabalhos de consumidores, cancelamentos, pausas nem entregas ambíguas.

## Retorno por conversa

Em conciliação posterior ao corte, os 258 recibos QUEUED_TO_CHAT têm IDs distintos de fila, correspondência de request.thread_id com delivery.thread_id e nenhuma entrada ainda pendente em queue_1.sqlite. Abrangem 13 chats de sete raízes. Em thread_history_1.sqlite, filtrar thread_items de tipo mcpToolCall desde o início do recorte, servidor localworker, ferramenta local_result e status completed. Cruzar arguments.job_id com o pedido e comparar thread_id e completed_at_ms com a origem e o horário terminal do job. Cada um dos 258 teve exatamente uma chamada concluída no chat correto após o término. Nenhuma leitura em outro chat. Isso comprova a obtenção do resultado. Não distingue ativação automática de ação humana nem garante resposta final satisfatória.

Dos 12 pausados antes do envio, dez também tiveram leitura no chat correto. Os dois sem leitura correspondem a a865e1f8c8ff5607, turno posterior, e 9adf92b99453c912, autorização não verificável. Não reativar. d60a5873b3757b1f e 7843d93d523a0842 tiveram leitura sem nota. Os 12 cancelamentos têm STOP independente das pausas.
