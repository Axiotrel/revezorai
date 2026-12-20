# Verificação de FT-RETOMADA-UNICA

## Causa observada

Em leitura dos artefatos e de thread_turns, os três jobs associados ao mesmo turno tiveram entrega QUEUED_TO_CHAT, ativação REQUESTED e revisão antes do término da conversa de origem naquele turno. Referências anônimas do inventário anterior e instantes UTC conforme o relógio dos registros.

| Referência | Enfileirado | Revisado | Nota Q8S |
| --- | --- | --- | --- |
| fd14bc13354ac2dc | 20h50min10s | 20h50min42s | 4 |
| 58090f3be3e5fed0 | 21h06min51s | 21h07min15s | 5 |
| 49866e14edf77454 | 21h12min54s | 21h13min17s | 10 |

A fila do Desktop podia consumir o aviso depois que a avaliação já havia encerrado o trabalho do Supervisor. Havia duas causas adicionais. Consultas MCP reconciliavam a entrega antes de devolver o resultado e o caminho de ativação de entradas aceitas não verificava a revisão Q8S.

## Evidências de correção

O contrato 7b5d8f8 e a implementação [dee86cf](https://github.com/Axiotrel/revezorai/commit/dee86cf4cf1efe4a57b20c8e99378112bf3833fe) mantêm o aviso em WAITING_ORIGIN_TURN no diretório do job. A tarefa local existente reconcilia o fim do turno e a autorização sem inferência. A trava compartilhada com Q8S protege a decisão de envio e ativação. Uma avaliação válida do retorno atual gera SUPPRESSED_REVIEWED. A mera emissão do recibo não suprime a retomada. As consultas MCP não enviam mensagens. Um novo pedido no mesmo destino mantém identidade própria.

* Executar `node --test constructor/test-multichat-delivery.mjs`. Três raízes e três chats temporários, SQLite e processos independentes, com CLI e navegação substituídos por registros de efeitos. Os três retornos revistos, incluindo uma falha com nota zero, tiveram zero envios e zero ativações, inclusive após reinício e reconciliação concorrente. Na rodada seguinte, dois retornos sem avaliação foram enviados e ativados exatamente uma vez cada. A avaliação do terceiro bloqueou a entrega. Para três entradas já aceitas, só o chat sem revisão recebeu ativação pelo Worker e as duas entradas revisadas permaneceram intactas.
* `npm test` passou com 31 e 4 testes, além das verificações de progresso, contexto, continuidade e recibos. O teste MCP real confirmou que local_result e local_status preservam uma entrega pendente. Também passaram test-supervisor-review.mjs, test-job-control.mjs e test-delivery-message.mts com baseline 1de8645.
* A instalação aguardou um job ativo por evento local. Recibo de instalação igual ao commit publicado, Worker 1.0.0, governança v0.1.22 e registro MCP OK. Conferidos 41 arquivos distribuídos, os 15 arquivos de cada um dos dois Supervisores e 42 arquivos por cópia de recuperação, incluindo configuração e manifesto verificado. O módulo instalado reconheceu as três avaliações históricas. Entre 485 recibos de fila retidos e correlacionados, nenhum continuava pendente no Desktop no instante da conferência.
* Limite da plataforma. Não há remoção direta de entradas em SQLite. A integração pode bloquear a própria ativação de entradas antigas, mas não revogar mensagens aceitas pelo Desktop. Os ensaios mediram envios e ativações e não requisitaram inferência paga. Não há medição da cobrança histórica.
