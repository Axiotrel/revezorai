# Verificação da retomada por chat e projeto

Os recibos de 14/12/2026 continham confirmações de enfileiramento em projetos distintos. O callback entregava a mensagem a `codex queue` com a raiz e o chat corretos, mas omitia a opção de retomada. O CLI usado pela instalação, versão `0.174.0-alpha.17`, aceita `queue --resume` e pode informar falha da retomada em stderr mesmo quando o enfileiramento retorna zero.

Na regressão isolada, processos independentes entregaram três conclusões a três pares de chat e diretório. O teste verificou o pedido nativo de retomada, o aviso de falha após aceite e a compatibilidade com CLI legado. Dois reconciliadores simultâneos ativaram cada destino elegível uma vez. Um recibo trocado não autorizou navegação, um turno interrompido ficou pausado e o número de mensagens permaneceu em três. A fila e o histórico do teste usam SQLite. O CLI e a navegação do Desktop são simulados.

`npm test` passou com 17 testes e as verificações adicionais de progresso, contexto, Supervisor e recibos. O gerador conferiu 65 artefatos. A inspeção local confirmou o registro do protocolo `codex` no pacote do Desktop e a observação da janela aberta.
