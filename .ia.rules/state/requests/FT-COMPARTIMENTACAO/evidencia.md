# Verificação de 8 de dezembro de 2026

## Despacho no consumidor

Às 15h44 de São Paulo, o último despacho nos estados persistidos do Worker tinha sido criado às 12h54min58s. O índice ativo e os registros de repasse concordavam com a ausência de novo despacho após a instalação da correção de `5a452c9`. O controle com o modelo instalado concluiu leitura, edição e teste em 186,099 s, em repositório temporário. Permanece pendente observar um despacho real posterior no consumidor, confrontar seu resultado com os arquivos alterados, verificar as leituras e conferir que o teste previsto passou. [Issue #1 e evidência anterior](https://github.com/JeanCarloEM/gpt-localworker/issues/1#issuecomment-7523930692)

## Autoridade e testes

Os cinco hashes do lock conferiram com os bytes UTF-8, normalizados para LF, da [distribuição oficial da revisão adotada](https://github.com/jcempro/agents.md/tree/da36c22404a67037c17de922464a661a0265cdf1/dist/.ia.rules/resources/execution-role). O verificador de governança confirmou 164 arquivos e 47 nós normativos. As duas necessidades de evolução central já tinham Issue. Foram complementados o pertencimento, as alternativas e os critérios de aceite. [Fila canônica](https://github.com/jcempro/agents.md/issues/15#issuecomment-7527446868) · [Mensagem de repasse](https://github.com/jcempro/agents.md/issues/16#issuecomment-7527451029)

`npm test` passou com paridade dos 60 artefatos, seleção dos três papéis, recusa de dependência inválida, descoberta das duas extensões locais, deduplicação, edição com teste, revisão do repasse e continuidade. O teste do Worker usou um servidor Ollama simulado. O controle dedicado de Q8S passou por MCP stdio e SQLite. A comparação do callback com o histórico cobriu COMPLETED e FAILED sem enviar mensagens.

Em perfil temporário no Windows PowerShell 5.1, o pacote foi instalado fora do checkout com os recursos de governança fornecidos separadamente, registro MCP pelo CLI e sem iniciar modelo ou watchdog. Uma segunda cópia do pacote atualizou a instalação e preservou a origem, o ID, o modelo e a janela. O teste `constructor/test-hybrid-install.ps1` também cobriu adoção SW-HYBRID e recuperação do ID a partir do marcador de origem legado.

A instalação de uso fica fora da raiz de escrita desta solicitação. A comparação somente leitura encontrou revisões anteriores de `worker-core.mjs` e `delivery.mjs` nessa instalação. O pacote versionado está preparado para atualização pelo instalador oficial. A absorção integral do provedor continua condicionada à decisão e à entrega efetiva do projeto central.

## Instalação de uso e verificação no consumidor

Em 08/12/2026, com autorização expressa, o instalador oficial atualizou o Worker de uso. A comparação inicial dos 37 arquivos instalados de distribuição coincidiu por SHA-256 e o JSON de configuração permaneceu equivalente. A revisão central v0.1.17 já adotada por este checkout foi confrontada com os cinco arquivos publicados em `06842c7037fa829f0d26381519b500998508de20`. O instalador aplicou o lock correspondente e atualizou a identificação global. O nome do modelo e a janela de 32768 tokens foram preservados.

O despacho real das 16h24min56s (São Paulo) pediu alterar o escritor de shards e executar o verificador de comportamento. Em `evidence.jsonl` houve duas leituras bem-sucedidas de caminhos distintos, uma edição bem-sucedida e uma execução do verificador com saída 1. O log registrou uma inferência com os dois arquivos em contexto. O recibo confirmou `qwen3-coder-next-32k` solicitado, relatado e encontrado na amostra de `/api/ps`, com janela de 32768. O teste executou dois casos e ambos falharam por `ReferenceError: deflate is not defined`. A edição havia trocado o import, mantendo a chamada antiga. O Supervisor do consumidor corrigiu a chamada depois e relatou quatro testes aprovados. A Issue #1 continua aberta até um despacho real que contenha edição completa e teste aprovado sem releituras desnecessárias. Os dados privados permanecem na instalação.
