## Operação e verificação

### Preparação de um despacho

Consulte `local_monitor` com `memory_mode` igual a `read-only` ou `write`. A resposta inclui as classes observadas na instalação, sua frequência e uma ação por classe. O catálogo e o índice usam somente Node e SQLite locais. Encaminhar o resumo ao modelo consome contexto. O cliente antigo continua podendo chamar a ferramenta sem argumentos.

Para análise, indique a pergunta e as fontes locais; estime o material a ler. Para edição, vincule o alvo ao teste independente. Em trabalhos com dependências, planeje o conjunto e use `queue.after` somente depois do aceite do predecessor. Uma unidade deve conseguir entregar um resultado utilizável. No diretório instalado, `node operational-memory.mjs --catalog` detalha os testes; `--index` reconcilia falhas retidas após uma interrupção. A base privada `operational-memory.sqlite` preserva uma linha por ocorrência e usa o SHA-256 do ID local como referência.

### Fila entre conversas

Para versionar uma captura sanitizada do histórico da instalação, use `node operational-memory.mjs --export`. A saída JSON tem schema explícito, campos permitidos e ordem estável. A consulta MCP continua enviando somente o resumo por modo.

Para obter a chave no preparo, envie `prepare_queue_id:true` a `local_monitor`. Use o `queue_id` retornado em `queue.id`; ele ainda não reserva nem inicia trabalho. Também é possível gerá-lo localmente com `crypto.randomUUID()`. Conserve o UUID enquanto reconciliar o mesmo pedido. Outra unidade recebe outro UUID.

Em `local_analyze`, envie `queue.id` com um UUID estável da atribuição. Uma repetição do mesmo pedido recupera seu job. Conserve os argumentos e o turno ao reconciliar. `QUEUED` registra o aceite durável. A execução começa quando o runner assume a reserva. Clientes que omitem `queue` mantêm o contrato anterior de início imediato ou `WORKER_BUSY`.

Abra **Fila de execução** no monitor, ou use o `queue_url` retornado por `local_monitor`. O painel distingue espera, reserva e execução. As setas movem apenas vizinhos de chats diferentes. O executor confere a sequência original antes de executar.

Quando já houver trabalho na mesma raiz Git, registre em `queue.independence` por que os efeitos, arquivos e pré-condições são independentes. Se o pedido consumir um resultado anterior, aguarde a conclusão, revise e declare o aceite com os IDs em `queue.after`. Uma falha exige conciliação das alterações parciais antes de um novo pedido.

Para consolidar pendências próprias, use o canal nativo `local_cancel` com `job_id` e `pending_owner` igual ao chat de origem. Confirme `CANCELLED` para cada pedido e submeta uma nova atribuição com os textos originais, os requisitos complementares e os IDs em `queue.replaces`. Uma reserva já promovida impede esse cancelamento condicional. O STOP manual do painel continua disponível para o desenvolvedor.

O procedimento completo e atualizado está em [howto.md](../howto.md), especialmente nas etapas 3 a 7. Passe `repoPath` absoluto, tarefa completa e `thread_id` da conversa atual a `local_analyze`; confira identidade e diretório do chat. Use `read-only` por padrão. Após `RUNNING`, aguarde a entrega automática ao mesmo chat; ali consulte `local_result` uma vez e faça a revisão final.

Para testes, configure `TEST_REPO_PATH` com a cópia **limpa** de `jeancarloem.com.blog` e execute os três scripts indicados no guia principal. Não há caminho de máquina presumido.
Em manutenção SW-HYBRID com edição validada, inclua o texto literal `finish_after_validation` em `task` e habilite o campo de mesmo nome. Calcule o hash do escopo depois de definir o texto. O provedor verifica ambos antes de admitir o pedido.
