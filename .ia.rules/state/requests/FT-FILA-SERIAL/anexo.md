# PROMPT — IMPLEMENTAÇÃO DO ENFILEIRAMENTO SEGURO DO LOCALWORKER, GOVERNANÇA POR ISSUES, INTEGRAÇÃO COM A CONVERSA DE OTIMIZAÇÃO DO AGENTS.MD E CONTROLE CONDICIONAL DA INSTALAÇÃO

## 1. Contexto e objetivo

Este projeto gerencia a instalação, a manutenção, a configuração, o diagnóstico (debug) e o funcionamento da integração com o `localworker`.

Atualmente, a integração permite atribuir apenas uma tarefa ao `localworker`. Essa restrição, embora preserve a execução de uma única solicitação por vez, impede que novas tarefas sejam atribuídas enquanto já existe outra solicitação pendente, limitando desnecessariamente o trabalho do desenvolvedor (`dev`), que pode atuar simultaneamente em vários projetos ou atender a diferentes necessidades por meio de múltiplos supervisores.

O objetivo é implementar um mecanismo de **enfileiramento de solicitações com execução serializada**, inspirado nos conceitos de fila e semáforo utilizados em sistemas multithread.

A integração DEVE permitir que múltiplos supervisores encaminhem solicitações ao `localworker`, inclusive simultaneamente, sem exigir que a solicitação anterior tenha sido concluída para aceitar uma nova atribuição.

Entretanto, o `localworker` DEVE continuar executando **exatamente uma solicitação por vez**. A existência de múltiplas solicitações atribuídas não significa autorização para execução paralela.

O mecanismo DEVE separar claramente:

- **Atribuição:** recebimento e registro de uma solicitação, independentemente da existência de outras.
- **Enfileiramento:** armazenamento e organização das solicitações ainda não executadas.
- **Execução:** processamento serializado das solicitações pelo `localworker`, limitado a uma execução ativa por vez.
- **Priorização:** possibilidade de o desenvolvedor alterar a ordem de atendimento da fila, respeitadas as restrições de dependência e origem.
- **Conclusão:** encerramento de uma solicitação e liberação segura do mecanismo de sincronização para a próxima execução.

O semáforo DEVE garantir exclusão mútua, com capacidade efetiva de execução igual a um. A fila DEVE permitir múltiplas atribuições pendentes, inclusive recebidas simultaneamente por diferentes supervisores.

A analogia com sistemas multithread mais antigos refere-se à possibilidade de múltiplas tarefas existirem e aguardarem atendimento, embora o processador execute apenas uma por vez. NÃO se deve interpretar essa analogia como requisito de implementação de threads ou processamento paralelo.

## 2. Inspeção do repositório e respeito à governança

Antes de modificar o projeto:

1. Examine a estrutura, a implementação atual, os arquivos normativos, o `AGENTS.md`, os RCFs e os demais mecanismos de governança aplicáveis.
2. Inspecione a integração com o `localworker`, os supervisores, os scripts de atribuição e execução e o painel de acompanhamento.
3. Identifique os pontos concretos que impedem o recebimento de múltiplas solicitações e os componentes que precisam ser modificados.
4. Identifique as disposições normativas existentes que afetam a implementação, bem como eventuais necessidades de criação, atualização ou complementação dessas normas.
5. Preserve a arquitetura, as convenções, os mecanismos e as funcionalidades existentes sempre que compatíveis com os requisitos desta tarefa.

NÃO presuma estruturas, funcionalidades, tecnologias, comandos, convenções ou comportamentos que não estejam fundamentados no repositório ou em suas disposições normativas. NÃO introduza mudanças arquiteturais ou dependências sem necessidade técnica demonstrada.

### 2.1. Governança normativa por issues

Toda necessidade de criação, alteração, complementação ou adequação normativa relativa ao `AGENTS.md` DEVE ser formalizada como uma **issue** no mecanismo de gerenciamento de issues adotado pelo repositório.

Isso inclui requisitos normativos identificados durante a implementação que precisem ser incorporados, corrigidos ou harmonizados com o `AGENTS.md`.

O agente executor DEVE:

- identificar e descrever objetivamente cada necessidade normativa;
- criar as respectivas issues, com escopo, justificativa, requisitos e critérios de aceitação suficientes para sua implementação;
- verificar issues existentes para evitar duplicidade;
- relacionar as issues aos requisitos e aspectos da implementação que as motivaram;
- distinguir claramente alterações normativas de alterações funcionais ou técnicas que não exigem modificação do `AGENTS.md`.

A criação de uma issue NÃO equivale à implementação de sua solução. As disposições normativas devem ser tratadas pelo fluxo de governança previsto, sem alterações diretas que contornem esse processo.

## 3. Autorização excepcional para acionamento da conversa de otimização do AGENTS.md

**Exclusivamente para esta solicitação, fica expressamente autorizado o acionamento automático e pontual da conversa denominada `Agents.md - Otimizar normas do produto`.**

Essa autorização constitui uma exceção específica ao fluxo habitual de interação entre conversas. NÃO deve ser interpretada como autorização permanente ou extensível a outras tarefas.

Após identificar e formalizar as necessidades normativas em issues, o agente DEVE utilizar o mecanismo efetivamente disponível para acionar automaticamente a conversa indicada, solicitando que ela:

1. Examine as issues criadas ou identificadas neste trabalho que envolvam necessidades normativas relacionadas ao `AGENTS.md`.
2. Implemente as questões normativas de sua responsabilidade, respeitando o escopo e os critérios de aceitação registrados nas issues.
3. Realize as alterações normativas necessárias no fluxo de governança correspondente.
4. Valide a implementação das issues solicitadas.
5. Publique o release normativo correspondente, incrementando a versão em `0.0.1` em relação à versão aplicável anterior, conforme a convenção efetivamente adotada pelo projeto.

O acionamento DEVE transmitir contexto suficiente para que a outra conversa compreenda as issues envolvidas, suas justificativas, seus requisitos e os resultados esperados, sem depender de informações implícitas ou de interpretações não documentadas.

### 3.1. Release normativo do AGENTS.md

Quando houver necessidades normativas que exijam alteração do `AGENTS.md`, a conversa acionada DEVE implementar e validar essas alterações e publicar o release normativo correspondente.

O incremento de versão DEVE respeitar a convenção efetivamente adotada pelo projeto. Para versões numéricas no formato `MAJOR.MINOR.PATCH`, isso corresponde ao incremento de uma unidade no componente `PATCH`, preservando os demais componentes.

A publicação DEVE seguir os procedimentos existentes, produzir os artefatos esperados e ser efetivamente verificada. NÃO basta criar uma tag, atualizar um arquivo ou anunciar uma versão sem concluir o processo de release.

NÃO se deve inventar uma convenção de versionamento, um formato de tag ou um mecanismo de publicação incompatível com o projeto.

O release normativo somente será considerado válido para esta atualização quando seu conteúdo efetivamente incorporar as disposições necessárias à implementação em questão. A mera existência de um release do `AGENTS.md`, sem compatibilidade comprovada com as alterações normativas exigidas por esta tarefa, NÃO satisfaz esse requisito.

### 3.2. Atualização da governança do repositório atual

Caso a conversa acionada implemente efetivamente as issues solicitadas, o repositório atual DEVE atualizar sua governança para refletir as alterações normativas resultantes.

Essa atualização DEVE:

- incorporar ou sincronizar as disposições normativas efetivamente implementadas, conforme o mecanismo de governança do projeto;
- preservar a hierarquia normativa e a coerência entre `AGENTS.md`, RCFs e demais documentos aplicáveis;
- evitar divergências entre a governança vigente no repositório atual e as disposições normativas resultantes da implementação;
- preservar as convenções, o histórico e os mecanismos de atualização existentes.

A atualização da governança do repositório atual é uma etapa posterior à implementação efetiva das issues. NÃO se deve presumir que houve implementação apenas porque a conversa foi acionada, respondeu ou publicou uma mensagem.

Caso a conversa não consiga implementar alguma issue, o agente DEVE registrar precisamente o que foi concluído, o que permaneceu pendente e a razão correspondente. NÃO deve declarar a governança atualizada em relação a alterações que não foram efetivamente implementadas.

Caso o mecanismo disponível não permita acionar automaticamente a conversa indicada, NÃO simule o acionamento nem declare que ele ocorreu. Registre objetivamente a limitação e preserve as issues e o contexto necessários para viabilizar a solicitação pelo meio efetivamente disponível.

## 4. Condição obrigatória para a instalação efetiva

A instalação efetiva desta atualização DEVE respeitar a existência de um release normativo do `AGENTS.md` compatível com as alterações que ela exige.

**Quando esta implementação exigir criação, alteração, complementação ou adequação normativa do `AGENTS.md`, a instalação efetiva da atualização SOMENTE PODERÁ ocorrer depois que existir um release do `AGENTS.md` que incorpore as disposições normativas correspondentes e seja compatível com a atualização.**

A condição constitui uma dependência de instalação, não apenas uma recomendação de governança. Portanto, enquanto o release normativo compatível não estiver efetivamente publicado e disponível, a instalação efetiva da atualização NÃO DEVE ser executada.

Para aplicar essa condição:

1. Identifique se a implementação realmente exige alterações no `AGENTS.md`.
2. Caso exija, formalize as necessidades em issues e siga integralmente o fluxo de governança e acionamento definido nesta solicitação.
3. Aguarde a implementação efetiva das alterações normativas e a publicação do release correspondente.
4. Verifique se o conteúdo do release é compatível com a atualização em questão, não bastando conferir apenas sua existência ou numeração.
5. Somente após essa verificação, prossiga com a instalação efetiva da atualização.

**Exceção expressa:** se a inspeção demonstrar que a implementação NÃO exige qualquer alteração, complementação ou adequação do `AGENTS.md`, essa condição de instalação torna-se inaplicável. Nesse caso, NÃO será necessário aguardar, solicitar ou exigir um novo release normativo do `AGENTS.md` para instalar a atualização.

A ausência de necessidade de alteração do `AGENTS.md` DEVE ser fundamentada na análise dos requisitos e das disposições normativas existentes, e não presumida apenas para dispensar o procedimento.

### 4.1. Distinção entre implementação, validação e instalação efetiva

A condição acima NÃO deve ser interpretada como impedimento para realizar a implementação, desenvolver os componentes, executar testes, preparar artefatos ou validar a solução em ambiente de desenvolvimento.

O bloqueio aplica-se especificamente à **instalação efetiva da atualização no ambiente a que ela se destina**.

Assim:

- A implementação e os testes PODEM prosseguir enquanto as questões normativas são tratadas.
- A criação e o acompanhamento das issues DEVEM prosseguir normalmente.
- O acionamento autorizado da conversa de otimização DEVE ocorrer quando houver necessidades normativas.
- A instalação efetiva DEVE permanecer bloqueada enquanto houver necessidade de alteração do `AGENTS.md` sem release normativo compatível publicado.
- Quando não houver necessidade de alteração do `AGENTS.md`, a instalação PODE prosseguir após as demais validações exigíveis, sem depender de um novo release normativo.

NÃO confunda o release normativo do `AGENTS.md` com eventuais releases funcionais ou de distribuição do produto. Cada publicação DEVE respeitar sua finalidade e seu fluxo próprio. Um release funcional do produto NÃO substitui o release normativo exigido nesta seção.

## 5. Integridade da fila e identificação das solicitações

Todas as solicitações DEVEM possuir identificação inequívoca de sua origem.

A identificação DEVE permitir determinar, no mínimo, qual chat e qual projeto originaram cada solicitação. Também DEVE permitir distinguir o supervisor responsável e o repositório ao qual a solicitação se refere, conforme as informações disponíveis na integração.

A origem NÃO pode depender exclusivamente do texto da solicitação, de seu conteúdo ou de informações ambíguas que possam ser confundidas com outra atribuição.

Cada solicitação DEVE preservar sua identidade e seus metadados durante todo o ciclo de vida: recebimento, enfileiramento, reordenação, execução, cancelamento e conclusão.

O recebimento de solicitações simultâneas por múltiplos supervisores DEVE ser tratado de maneira segura e consistente, sem perda, duplicação indevida, corrupção da fila ou atribuição incorreta de origem.

A implementação DEVE preservar a integridade da ordem de recebimento e das relações entre solicitações, especialmente quando houver múltiplas atribuições originadas pelo mesmo chat.

## 6. Preservação obrigatória da ordem por origem

O desenvolvedor PODE reordenar a fila para priorizar solicitações de diferentes origens. Entretanto, **NÃO PODE alterar a ordem relativa das solicitações originadas pelo mesmo chat**.

Essa restrição é essencial para preservar a sequência lógica de trabalho estabelecida entre o supervisor e o `localworker`.

Um mesmo chat de supervisor pode encaminhar diversas solicitações sucessivas, acrescentando requisitos, complementando instruções ou dividindo uma demanda em atribuições distintas. Essas solicitações podem ser apresentadas individualmente na fila, mas sua ordem de execução DEVE permanecer obrigatoriamente igual à ordem original de atribuição.

Permitir que o desenvolvedor inverta ou altere a sequência de solicitações de um mesmo chat pode comprometer a lógica do supervisor, a continuidade da implementação e a interpretação dos requisitos pelo `localworker`.

### 6.1. Regra de reordenação

A reordenação DEVE permitir intercalar solicitações de origens distintas, sem modificar a sequência interna de nenhuma origem.

Exemplo de sequência original:

| Posição | Origem | Solicitação |
|---|---|---|
| 1 | Chat A | A1 |
| 2 | Chat A | A2 |
| 3 | Chat A | A3 |
| 4 | Chat B | B1 |
| 5 | Chat B | B2 |

Uma reordenação válida poderia resultar em:

| Nova posição | Origem | Solicitação |
|---|---|---|
| 1 | Chat A | A1 |
| 2 | Chat B | B1 |
| 3 | Chat A | A2 |
| 4 | Chat B | B2 |
| 5 | Chat A | A3 |

Uma reordenação inválida seria, por exemplo, colocar A2 antes de A1 ou A3 antes de A2.

Portanto:

- O desenvolvedor PODE antecipar ou postergar solicitações de uma origem em relação às solicitações de outras origens.
- O desenvolvedor NÃO PODE inverter, ultrapassar ou reorganizar a sequência original de solicitações de um mesmo chat.
- A ordenação interna de cada origem DEVE ser preservada independentemente de quantas vezes a fila for reorganizada.
- A regra DEVE continuar válida mesmo quando existirem múltiplos supervisores, projetos e repositórios.

### 6.2. Proteção obrigatória na interface e na execução

Essa restrição NÃO pode ser implementada apenas como uma convenção visual ou uma limitação da interface.

A interface DEVE oferecer mecanismos visuais e interativos que impeçam ou sinalizem claramente operações de reordenação incompatíveis com a preservação da sequência de origem.

O desenvolvedor DEVE conseguir compreender visualmente quais solicitações pertencem à mesma origem e por que determinadas movimentações são permitidas ou bloqueadas.

A proteção, entretanto, DEVE existir também no próprio mecanismo que processa e executa a fila.

O script responsável pela execução DEVE validar a integridade da sequência antes de iniciar cada solicitação. Uma ordem inválida NÃO PODE ser executada apenas porque foi produzida por uma interação manual, uma chamada externa ou uma alteração direta dos dados da fila.

A segurança da execução NÃO DEVE depender da interface gráfica. A validação no mecanismo executor é obrigatória e deve constituir uma proteção efetiva, inclusive quando a interface estiver indisponível ou for contornada.

## 7. Painel de acompanhamento e página exclusiva da fila

O painel de acompanhamento da integração DEVE possuir uma página exclusiva para gerenciamento do enfileiramento.

Essa página DEVE permitir ao desenvolvedor:

- visualizar todas as solicitações atribuídas e ainda não executadas;
- identificar inequivocamente a origem de cada solicitação;
- distinguir os supervisores, chats, projetos e repositórios envolvidos;
- visualizar o estado de cada solicitação;
- compreender a sequência de execução prevista;
- reordenar manualmente as solicitações, respeitando a preservação obrigatória da ordem por origem;
- identificar solicitações relacionadas ou pertencentes a uma mesma sequência de trabalho;
- compreender visualmente quais reordenações são permitidas e quais são bloqueadas;
- acompanhar a solicitação que está efetivamente em execução, sem confundi-la com as solicitações apenas enfileiradas.

A interface DEVE tornar evidente a distinção entre solicitações pendentes e solicitações em execução.

Uma solicitação em execução NÃO DEVE ser tratada como um item livremente reordenável na fila. A interface DEVE refletir o estado real do mecanismo executor e impedir que operações de reordenação comprometam a execução em andamento.

A interface DEVE manter consistência com a fila efetivamente processada. Não basta apresentar uma ordenação visual diferente daquela respeitada pelo script executor.

## 8. Disciplina de atribuição dos supervisores

A possibilidade de enfileirar múltiplas solicitações NÃO deve incentivar a fragmentação excessiva de uma mesma demanda nem o acúmulo indiscriminado de atribuições para um mesmo repositório.

O supervisor DEVE considerar as atribuições já existentes antes de encaminhar uma nova solicitação.

### 8.1. Preferência por uma única atribuição pendente por demanda e repositório

Quando um supervisor receber novos requisitos ou atualizações de uma demanda e já existir uma atribuição sua pendente no `localworker`, mas ainda não em execução, PODE — e, quando tecnicamente mais prudente, DEVE — avaliar o cancelamento de uma ou mais atribuições pendentes e sua substituição por uma solicitação consolidada ou por um conjunto reorganizado de solicitações.

Essa possibilidade permite atualizar a demanda sem acumular solicitações redundantes, desatualizadas ou parcialmente sobrepostas.

A consolidação pode resultar em:

- uma única solicitação que reúna os requisitos atualizados;
- múltiplas solicitações reformuladas, quando a divisão for tecnicamente necessária;
- uma nova sequência de atribuições coerente com a demanda atualizada.

O supervisor DEVE preservar os requisitos e as informações relevantes das solicitações substituídas. O cancelamento e a reformulação NÃO podem ocasionar perda silenciosa de requisitos ainda válidos.

Essa possibilidade refere-se às atribuições pendentes e ainda não iniciadas. A implementação NÃO DEVE presumir que uma solicitação já em execução possa ser cancelada ou substituída pelos mesmos mecanismos, sem antes verificar o comportamento efetivamente suportado pela integração.

### 8.2. Prevenção de acúmulo e efeito cascata

Tanto quanto possível, um mesmo chat, supervisor e repositório DEVEM evitar acumular múltiplas atribuições pendentes quando já existir outra atribuição relacionada.

Mais amplamente, o supervisor DEVE priorizar a existência de apenas uma atribuição ativa ou pendente por projeto/repositório, salvo quando houver justificativa técnica inequívoca para a segregação das tarefas.

Essa disciplina é necessária porque solicitações ainda não executadas ou em execução podem falhar, e a implementação pode resultar em alterações parciais. A ocorrência desses problemas pode produzir um efeito cascata: atribuições posteriores passam a depender de alterações que não foram concluídas, falharam ou deixaram o repositório em estado inconsistente.

O supervisor NÃO DEVE presumir que uma atribuição será concluída corretamente apenas porque foi aceita ou inserida na fila.

Antes de encaminhar novas atribuições para o mesmo repositório, DEVE considerar o estado das atribuições existentes, a possibilidade de falhas, a existência de alterações parciais e as dependências entre as tarefas.

### 8.3. Exceção: tarefas comprovadamente independentes

A existência de uma atribuição anterior NÃO impede absolutamente o enfileiramento de outras tarefas para o mesmo repositório.

A segregação é admissível quando houver **desacoplamento técnico inequívoco e justificativa suficiente para demonstrar que as tarefas podem ser executadas independentemente**.

Essa justificativa DEVE considerar que a falha, a interrupção ou a implementação parcial de uma tarefa anterior não impeça a execução segura das demais nem produza inconsistências entre as alterações.

A mera possibilidade de executar duas tarefas em momentos distintos, a aparente separação de seus assuntos ou a conveniência de distribuí-las na fila NÃO constitui, por si só, evidência de independência.

Na ausência de justificativa técnica convincente, o supervisor DEVE privilegiar a consolidação ou a execução sequencial coordenada, evitando o acúmulo de atribuições para o mesmo repositório.

## 9. Requisitos de sincronização e segurança operacional

A implementação DEVE assegurar que o comportamento da fila permaneça consistente diante de atribuições simultâneas, reordenações manuais e transições de estado das solicitações.

Em particular:

- O `localworker` NÃO PODE iniciar mais de uma solicitação simultaneamente.
- Múltiplos supervisores DEVEM poder registrar solicitações sem depender da conclusão da solicitação atualmente executada.
- A inclusão, remoção, cancelamento ou reordenação de solicitações NÃO DEVE corromper a fila.
- A ordem por origem DEVE ser preservada em todas as operações.
- Uma solicitação NÃO DEVE ser executada mais de uma vez indevidamente em razão de concorrência, repetição de chamada ou falha de atualização.
- A liberação do mecanismo de sincronização DEVE ocorrer de maneira segura após o encerramento da execução, inclusive diante de falhas.
- Uma falha no processamento de uma solicitação NÃO DEVE deixar o mecanismo permanentemente bloqueado nem permitir a execução concorrente indevida.
- O estado exibido no painel DEVE corresponder ao estado efetivo do processamento.
- Alterações na governança ou nos scripts de integração NÃO DEVEM comprometer a integridade das solicitações já registradas ou em processamento.

Esses requisitos DEVEM ser implementados respeitando a arquitetura e os mecanismos já existentes no repositório.

## 10. Testes e validação

A implementação DEVE contemplar e validar, no mínimo, os seguintes cenários:

1. Um supervisor atribui várias solicitações sucessivas sem aguardar a conclusão da primeira.
2. Múltiplos supervisores atribuem solicitações simultaneamente.
3. O `localworker` recebe várias solicitações, mas executa somente uma por vez.
4. O desenvolvedor reordena solicitações de origens distintas.
5. O desenvolvedor tenta inverter solicitações da mesma origem, e a operação é impedida.
6. Uma solicitação de uma origem é intercalada com solicitações de outras origens sem modificar a sequência original daquela origem.
7. A fila é alterada por uma operação que não parte da interface, e o executor impede a execução de uma sequência inválida.
8. Um supervisor atualiza uma demanda que já possui atribuições pendentes e pode consolidá-las ou reformulá-las sem perda de requisitos.
9. Uma atribuição falha ou termina parcialmente, sem provocar execução indevida, bloqueio permanente ou inconsistência silenciosa na fila.
10. Existem tarefas distintas para o mesmo repositório, e o supervisor precisa avaliar se há desacoplamento técnico suficiente para justificar sua segregação.
11. Ocorrem inclusões, cancelamentos e reordenações durante o ciclo de processamento.
12. O painel e o mecanismo executor permanecem consistentes após as alterações.
13. Solicitações recebidas simultaneamente preservam sua identidade, origem e integridade.
14. A atualização ou interrupção da interface não compromete a fila nem as garantias de execução.
15. As necessidades normativas identificadas são formalizadas em issues, sem alterações de governança que contornem o fluxo estabelecido.
16. A conversa autorizada é acionada pelo mecanismo disponível e recebe o contexto necessário para tratar as issues.
17. Quando as issues forem efetivamente implementadas, a governança do repositório atual é atualizada e validada.
18. O release normativo do `AGENTS.md` é verificado quanto à compatibilidade com as alterações exigidas.
19. A instalação efetiva permanece bloqueada enquanto houver necessidade de alteração normativa sem release compatível publicado.
20. Quando não houver necessidade de alteração do `AGENTS.md`, a instalação efetiva não fica condicionada à publicação de um novo release normativo.
21. Após a disponibilização e validação do release normativo compatível, a instalação efetiva pode prosseguir.
22. O incremento de versão e a publicação solicitados à conversa acionada são efetivamente realizados, quando aplicáveis, conforme a convenção do projeto.

Corrija os problemas encontrados e repita as validações pertinentes. NÃO declare concluída uma funcionalidade que não tenha sido efetivamente verificada.

## 11. Execução e critério de conclusão

Execute a implementação de ponta a ponta, respeitando a governança e o fluxo excepcional de acionamento autorizados nesta solicitação.

A conclusão exige:

1. Múltiplos supervisores poderem atribuir solicitações simultaneamente.
2. Todas as solicitações aceitas serem registradas e enfileiradas corretamente.
3. O `localworker` continuar executando exatamente uma solicitação por vez.
4. O desenvolvedor dispor de uma página exclusiva para visualizar e reordenar a fila.
5. A reordenação entre origens distintas ser possível.
6. A ordem original das solicitações de uma mesma origem ser inviolável.
7. A proteção dessa ordem existir tanto na interface quanto no script executor.
8. Os supervisores considerarem as atribuições existentes e evitarem acúmulo desnecessário de tarefas para um mesmo repositório.
9. A consolidação, o cancelamento e a reformulação de atribuições pendentes serem tratados com segurança.
10. Exceções por desacoplamento técnico serem justificáveis e não comprometerem a integridade das demais tarefas.
11. As necessidades normativas relacionadas ao `AGENTS.md` serem formalizadas em issues.
12. A conversa `Agents.md - Otimizar normas do produto` ser acionada automaticamente, exclusivamente no âmbito desta autorização, para tratar as issues solicitadas e publicar o release normativo correspondente, com incremento de `0.0.1`, quando houver alterações normativas.
13. Caso as issues sejam efetivamente implementadas, a governança do repositório atual ser atualizada e validada.
14. A necessidade ou não de alteração do `AGENTS.md` ser efetivamente determinada, sem presunções.
15. Quando houver necessidade de alteração normativa, o release compatível do `AGENTS.md` estar publicado e validado antes da instalação efetiva.
16. Quando não houver necessidade de alteração do `AGENTS.md`, a instalação efetiva não ser condicionada desnecessariamente a um novo release normativo.
17. Os cenários relevantes de concorrência, falha, reordenação, continuidade, governança e instalação serem efetivamente testados.

Ao finalizar, apresente relatório objetivo, distinguindo:

- alterações funcionais e técnicas implementadas;
- necessidades normativas identificadas e respectivas issues;
- resultado do acionamento da conversa autorizada;
- issues efetivamente implementadas ou ainda pendentes;
- alterações de governança realizadas no repositório atual, quando aplicável;
- existência, versão e compatibilidade do release normativo do `AGENTS.md`, quando exigível;
- resultado da validação da condição de instalação;
- confirmação da instalação efetiva ou justificativa objetiva para sua não realização;
- testes executados e respectivos resultados;
- limitações, falhas ou etapas não concluídas, com suas justificativas.

NÃO afirme que uma issue foi implementada, que uma conversa foi acionada, que a governança foi atualizada, que um release foi publicado ou que a instalação foi realizada sem evidência da respectiva operação.

**Diretriz central:** o sistema DEVE permitir liberdade de atribuição e priorização, mas preservar rigorosamente a serialização da execução, a identidade das origens e a ordem lógica das solicitações de cada chat. A fila deve ampliar a autonomia do desenvolvedor sem comprometer a integridade, a previsibilidade e a continuidade do trabalho dos supervisores e do `localworker`. As necessidades normativas DEVEM seguir o fluxo de issues e a autorização excepcional de acionamento da conversa de otimização do `AGENTS.md`. Quando houver alteração normativa necessária, a instalação efetiva DEVE aguardar um release normativo compatível; quando não houver necessidade de alteração do `AGENTS.md`, essa dependência NÃO se aplica.