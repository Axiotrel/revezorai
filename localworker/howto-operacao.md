## Operação e verificação

### Fila entre conversas

Em `local_analyze`, envie `queue.id` com um UUID estável da atribuição. Uma repetição do mesmo pedido recupera seu job. Conserve os argumentos e o turno ao reconciliar. `QUEUED` registra o aceite durável. A execução começa quando o runner assume a reserva. Clientes que omitem `queue` mantêm o contrato anterior de início imediato ou `WORKER_BUSY`.

Abra **Fila de execução** no monitor, ou use o `queue_url` retornado por `local_monitor`. O painel distingue espera, reserva e execução. As setas movem apenas vizinhos de chats diferentes. O executor confere a sequência original antes de executar.

Quando já houver trabalho na mesma raiz Git, registre em `queue.independence` por que os efeitos, arquivos e pré-condições são independentes. Se o pedido consumir um resultado anterior, aguarde a conclusão, revise e declare o aceite com os IDs em `queue.after`. Uma falha exige conciliação das alterações parciais antes de um novo pedido.

Para consolidar pendências próprias, use o canal nativo `local_cancel` com `job_id` e `pending_owner` igual ao chat de origem. Confirme `CANCELLED` para cada pedido e submeta uma nova atribuição com os textos originais, os requisitos complementares e os IDs em `queue.replaces`. Uma reserva já promovida impede esse cancelamento condicional. O STOP manual do painel continua disponível para o desenvolvedor.

O procedimento completo e atualizado está em [howto.md](../howto.md), especialmente nas etapas 3 a 7. Passe `repoPath` absoluto, tarefa completa e `thread_id` da conversa atual a `local_analyze`; confira identidade e diretório do chat. Use `read-only` por padrão. Após `RUNNING`, aguarde a entrega automática ao mesmo chat; ali consulte `local_result` uma vez e faça a revisão final.

Para testes, configure `TEST_REPO_PATH` com a cópia **limpa** de `jeancarloem.com.blog` e execute os três scripts indicados no guia principal. Não há caminho de máquina presumido.
