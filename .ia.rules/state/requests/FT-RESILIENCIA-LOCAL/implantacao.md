# Implantação e parecer de FT-RESILIENCIA-LOCAL

## Distribuição

O [pedido](prompt.md), o [plano](plano.md), o [recorte](inventario.md), os [diagnósticos](diagnosticos.csv) e a [validação por classe](validacao.md) formam o registro desta intervenção. O relógio do cliente e o das evidências divergem. Usar os instantes dos registros ao reproduzir os cruzamentos.

O commit de execução [93f0c6a](https://github.com/Axiotrel/revezorai/commit/93f0c6a4d8d1c8e7548101f1a61d82bb67f54e65) foi publicado em main e instalado pelo hook oficial. Recibo localworker.installedCommit igual ao HEAD remoto no momento da instalação. Registro MCP OK, dois SUPERVISOR_PAYLOAD_UPDATED e status INSTALLED. A versão declarada do Worker permanece 1.0.0. A versão do pacote de desenvolvimento é 0.0.0. O incremento autorizado de patch pertence à governança.

* Comparação SHA-256 após a instalação. Os 41 arquivos distribuídos do Worker, exceto a configuração personalizada, coincidem com a fonte. Cada Supervisor tem os 15 arquivos correspondentes ao pacote e 42 arquivos de recuperação idênticos à instalação, incluindo a configuração. Verificados os dois manifestos, nomes e hashes.
* CodexLocalWorkerWatchdog registrou último resultado 0 na observação. A API local respondeu 0.40.25. O instalador da governança com VerifyOnly confirmou o diretório da revisão publicada.
* `npm test` com a versão adotada passou em dois grupos de 29 e 4 testes, sem falha, mais as verificações de contexto, progresso, Supervisor e recibos. A fonte e a distribuição passaram na conferência dos 65 artefatos. `node constructor/verify-resilience-audit.mjs` passou após instalar.
* O ensaio adicional com o modelo real qwen3-coder-next-32k em 9052123, antes da troca normativa, concluiu em 131,34 s. O teste test-write-recovery-live.mts registrou uma inferência, uma leitura, uma edição, um comando de validação e conferência independente do cálculo. Esse teste não interrompeu o serviço compartilhado.
* Uma tentativa de executar testes auxiliares avulsos em lote falhou em sete entradas. As causas foram parâmetros específicos de execução, dependências ausentes nas cópias de teste e uma ferramenta interativa. Continuidade e autorização agora usam alvos temporários próprios e o monitor recebeu o lock faltante em 3dfb616. Passaram com o runtime indicado o ensaio de preservação de recibos extensos e o de mensagem com baseline 1de8645. A ferramenta test-sequential-compaction exige envio ao chat real e não foi acionada com confirmação de envio. Ela não integra a suíte obrigatória.

## Governança e GUI

A [Issue 24](https://github.com/Axiotrel/agents.md/issues/24) foi encerrada. O [release v0.1.22](https://github.com/Axiotrel/agents.md/releases/tag/v0.1.22) foi confirmado como público e mais recente. Tag df82ae9344be79783ec6bd45ad41c1e34058efec. SHA-256 de agents-v0.1.22.zip conferido em memória contra o valor do GitHub, 8224026cd1082ca1e8ec3abcc34351c91c006f739a7d77a234eb35b52b8736b1. O projeto responsável informou 34 suítes aprovadas, CI de Linux, Windows e macOS e adoção em 759068b. A fonte publicada mudou somente o módulo supervisor.md entre os cinco consumidos. A adoção oficial do RevezorAÍ está em 0beca5b.

A lista da GUI foi reconciliada duas vezes. São 12 entradas e 11 raízes distintas, uma delas com duas entradas. O atualizador oficial de cada projeto aplicou a governança. Nas 11 raízes, release-version local e referência de acompanhamento registraram 0.1.22 e os cinco módulos conferiram com o ZIP. A identidade GitHub 1302084478 reconciliou o nome legado da origem. Após duas recusas da revisão automática, simulações e controles de hash, destino, plano, árvore e ancestralidade permitiram limitar o efeito. Os dois projetos com commits locais tiveram publicação normativa separada. Os commits locais anteriores não se tornaram ancestrais das referências publicadas.

A implantação não enviou comandos de retomada a chats de consumidores. O único chat criado e instruído foi o da governança. Não interromper atividades alheias. A fotografia de estados da GUI variou durante o período, inclusive um chat que passou de ocioso a ativo. Não há atribuição de causa desse evento nem prova de recarga em memória por todos os processos abertos. A instalação em disco não atesta a execução posterior de cada projeto.

O atualizador de um consumidor regenerou .ia.rules/agents-update.lock.json, já rastreado por aquele repositório. A regra de atualização em .ia.rules/core/update/scenario.md exclui o lock do commit normativo. A versão correta foi preservada no disco sem publicar o controle privado. Outras mudanças concorrentes e históricos locais ficaram com os respectivos donos. Não há declaração de limpeza global de repositórios de terceiros.

## Aceite

Aprovação técnica restrita à distribuição, versões e verificações acima. Sem aceite integral. As causas da interrupção externa original, as correções de domínio em consumidores, as duas entregas pausadas sem leitura, a qualidade semântica das tarefas e os valores de processamento pago não estão resolvidos por esta intervenção. Os indicadores de leitura por chat constam da validação, sem atribuir a ativação ao mecanismo automático quando o histórico não a distingue. Não há prova de recuperação automática de todo efeito externo sem recibo. Repetir uma ação de resultado incerto ou reativar uma pausa sem autorização comprometeria a integridade.
