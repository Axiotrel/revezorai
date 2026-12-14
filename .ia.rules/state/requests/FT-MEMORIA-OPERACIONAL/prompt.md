# PROMPT — Diagnosticar e corrigir falhas Supervisor ↔ LocalWorker, otimizar delegações e instituir memória operacional determinística

## Objetivo

Investigar as falhas recorrentes observadas em múltiplas interações Supervisor ↔ Worker em **13/12/2026**, identificar causas comprováveis e corrigir os problemas no repositório autorizado. Aprimorar também a qualidade da delegação, reduzir retrabalho e consumo pago do Supervisor e estabelecer memória operacional persistente, automática, determinística e de baixíssimo custo de contexto.

## Contrato e limites

1. **Não presuma** arquitetura, causa, quantidade de ocorrências, sequência, ferramentas, protocolos, arquivos, caminhos, versões, permissões ou estado operacional. Descubra-os nas fontes e no ambiente efetivamente utilizados.
2. Trate relatos como evidência inicial, não como diagnóstico. Diferencie fatos observados, hipóteses, inferências, causas comprovadas, lacunas e riscos residuais.
3. Antes de alterar qualquer elemento, consulte e cumpra as normas, contratos, decisões, precedências e fluxos vigentes. Identifique a autoridade de cada fonte; não altere normas para legitimar implementação divergente.
4. Preserve evidências relevantes, mas **não exponha nem propague** credenciais, tokens, dados pessoais, conteúdo privado ou outros segredos em issues, logs compartilhados, relatórios ou commits. Use evidências sanitizadas e suficientes para diagnóstico e reprodução.
5. Faça alterações somente no repositório e ambiente autorizados para esta execução. No upstream que efetivamente gerencia a governança, a atuação direta limita-se à criação da issue normativa descrita abaixo. Não implemente diretamente nesse repositório.
6. Não declare uma operação, correção, instalação, publicação, release ou validação concluída sem evidência do respectivo resultado.

## 1. Inventário e diagnóstico das falhas

- Identifique o repositório, branch, versão, ambiente, configuração e mecanismos reais de interação entre Supervisor e LocalWorker.
- Localize e examine todas as interações malsucedidas acessíveis de **13/12/2026**: solicitações, delegações, respostas, handoffs, estados, logs, eventos, saídas de ferramentas e evidências correlatas. Preserve a sequência temporal somente quando comprovável.
- Para cada ocorrência identificável, registre: comportamento esperado e observado, etapa afetada, impacto, evidências, possibilidade de reprodução e estado do diagnóstico. Não invente ocorrências nem complete lacunas por suposição.
- Investigue, conforme a implementação encontrada, falhas de interpretação, decomposição, dimensionamento e atribuição de tarefas; excesso ou insuficiência de contexto; contratos de entrada/saída; execução; comunicação; sincronização; retorno; validação; retentativas; recuperação; permissões; limites de ferramentas e dependências externas.
- Avalie especificamente se o Supervisor tem delegado solicitações excessivamente abrangentes, grandes ou contextualmente extensas, provocando idas e vindas recorrentes, retrabalho, perda de foco e consumo pago que contradizem o objetivo de reduzir sua participação operacional.
- Identifique separadamente pressupostos e inferências incorretos do Supervisor e do LocalWorker. Para cada um, registre origem, evidência contrária, consequência e correção necessária. Não atribua erro a um dos lados sem evidência.
- Determine se há causas comuns ou classes independentes de falha. Não force diagnóstico ou solução únicos quando as evidências não sustentarem essa conclusão.
- Quando faltarem evidências, indique exatamente o que não pôde ser confirmado e como obtê-las; não apresente hipótese como fato.

## 2. Corrigir a estratégia de delegação e execução

- Defina e implemente critérios para o Supervisor converter solicitações em tarefas delegáveis **bem delimitadas, proporcionais e executáveis**, sem transmitir escopo excessivo nem fragmentar artificialmente o trabalho.
- Para cada delegação, transmitir apenas o contexto necessário, mas suficiente: objetivo, escopo, limites, fontes autorizadas, dependências, condições de conclusão, entregáveis e critérios verificáveis. Referenciar fontes locais em vez de copiar grandes blocos quando o mecanismo permitir.
- Para trabalhos amplos ou multidisciplinares, exigir planejamento integrado prévio, identificação das dependências e divisão em unidades coerentes. Manter visão global do resultado, mas delegar etapas com contratos claros e autonomia operacional.
- Evitar ciclos de esclarecimentos quando a informação puder ser obtida com segurança pelo próprio Worker nas fontes autorizadas. O Worker DEVE inspecionar e resolver autonomamente o que estiver dentro de seu escopo e autoridade; deve escalar apenas bloqueios reais, ambiguidades materiais, conflitos normativos ou decisões que excedam sua autoridade.
- Evitar também delegações curtas demais, sobrepostas, redundantes ou sem valor autônomo. A granularidade deve reduzir retrabalho e coordenação, não multiplicá-los.
- Definir mecanismos de retorno que entreguem resultado verificável, alterações realizadas, testes, bloqueios e referências de evidência, sem exigir que o Supervisor refaça a investigação ou a execução do Worker.
- Validar se o trabalho foi efetivamente executado e se atende à solicitação; resposta recebida, tarefa iniciada ou status de sucesso isolado não comprovam conclusão.
- Otimizar o fluxo para reduzir interações, repetição de contexto, retrabalho e consumo pago do Supervisor, sem sacrificar precisão, segurança, rastreabilidade ou qualidade.

## 3. Memória operacional automática, determinística e de baixo custo

Implementar mecanismos automatizados que não dependam de chamadas a modelos, serviços pagos ou análise manual do Supervisor para inventariar, registrar, consolidar e manter disponíveis as falhas e lições operacionais recorrentes.

- Descobrir a localização e o formato adequados conforme a governança e a estrutura real do repositório; não impor caminho previamente.
- Manter registro persistente, versionável, legível e disponível na instalação e ao Supervisor, inclusive em chats novos. A descoberta e a leitura inicial devem ser simples e previsíveis.
- Registrar, no mínimo quando comprovados: identificador/tipo da falha, sintoma, condição de ocorrência, causa confirmada ou estado de hipótese, impacto, orientação preventiva/corretiva, teste de regressão associado e referência sanitizada à evidência.
- Consolidar recorrências sem apagar ocorrências distintas nem transformar hipótese em regra. Preservar histórico e rastreabilidade de alterações no catálogo.
- Gerar automaticamente uma visão operacional **ultrassucinta**, otimizada para leitura pelo Supervisor e para consumo mínimo de tokens. Manter os detalhes no registro local e expor inicialmente apenas regras e alertas pertinentes à tarefa.
- A geração, atualização, indexação e validação desse registro DEVEM ser determinísticas e executadas localmente ou por mecanismo não pago. A leitura pelo Supervisor deve usar resumo compacto; não alegar custo zero de tokens quando houver conteúdo encaminhado ao modelo.
- Disponibilizar o resumo por mecanismo de descoberta/bootstrap compatível com a instalação, de modo que um chat novo não dependa da memória informal de conversas anteriores.
- Atualizar o catálogo após ocorrências confirmadas, correções, testes e novas evidências, evitando duplicidades, crescimento descontrolado e degradação da legibilidade.
- Usar os registros para orientar preventivamente novas delegações e para subsidiar correções, testes de regressão e melhorias futuras deste repositório. Não limitar o catálogo a um relatório histórico sem efeito operacional.
- Não registrar segredos, dados pessoais ou conteúdo privado; sanitizar referências e evidências sem eliminar o contexto técnico necessário.

## 4. Corrigir pressupostos e prevenir reincidência

- Converter os pressupostos/inferências incorretos comprovados do Supervisor e do LocalWorker em correções explícitas nos mecanismos, contratos, instruções ou validações apropriados, respeitando a autoridade de cada repositório.
- Diferenciar regras permanentes de observações incidentais. Só normatizar comportamento geral quando houver evidência e aplicabilidade suficientes; caso contrário, manter registro contextual.
- Criar testes que impeçam a reincidência das falhas confirmadas e validem o uso correto da memória operacional e dos critérios de delegação.
- Priorizar correções sistêmicas, reutilizáveis e de baixo acoplamento; não criar mecanismos ou restrições sem necessidade demonstrada.

## 5. Governança e encaminhamento de issues upstream

**Se os achados demonstrarem necessidade de alteração normativa**, identificar o repositório remoto upstream que efetivamente gerencia a governança e criar nele uma issue específica. Verificar a identidade do repositório por fontes normativas e metadados reais; não presumir proprietário, URL ou caminho.

A issue DEVE ser coesa, explícita, inequívoca e acionável, contendo:

- lacuna normativa e comportamento observado;
- comportamento/requisito esperado e impacto;
- evidências sanitizadas suficientes, condições de reprodução e distinção entre fatos e hipóteses;
- requisitos e critérios objetivos de aceite;
- dependências e efeitos sobre consumidores, quando comprovados;
- nenhuma credencial, segredo, dado pessoal ou conteúdo privado.

**Limite de atuação direta:** NÃO editar arquivos, normas, scripts ou workflows do repositório upstream; NÃO iniciar ali a implementação da responsabilidade descrita na issue; NÃO antecipar sua resolução. A atuação direta nesse repositório limita-se à criação da issue e ao registro de seu link/número. Se não for possível criá-la, entregar o texto pronto e declarar o impedimento, sem alegar publicação.

### Encaminhamento excepcional pela conversa do ChatGPT

Para esta solicitação, após criar uma issue acionável de governança, utilizar a conversa/programa do ChatGPT denominada **`Implementar issues acionáveis`**, caso esteja disponível no ambiente, para solicitar que o fluxo responsável implemente as issues criadas nesta execução. Encaminhar os links e requisitos exatos e solicitar retorno assim que cada issue tiver sido implementada, publicada e disponibilizada em release.

Esse encaminhamento delegado NÃO autoriza o executor desta tarefa a implementar diretamente no repositório de governança. Se a conversa não puder ser localizada ou acionada, registrar o impedimento e fornecer a solicitação pronta, sem afirmar que houve encaminhamento.

**Versionamento da governança:** cada release de governança DEVE incrementar a versão anterior em `0.0.1` (incremento de patch), respeitando e verificando o mecanismo real de versionamento antes da publicação. Não inventar versão, tag ou release; confirmar o valor efetivamente publicado.

## 6. Atualização corretiva e instalação

- Verificar se há atualização corretiva oficial pertinente às falhas identificadas. Confirmar origem, versão, publicação, integridade, compatibilidade e instruções de instalação.
- Instalar no ambiente/repositório consumidor autorizado somente quando a atualização estiver efetivamente publicada e autenticidade e compatibilidade estiverem verificadas.
- Não instalar alterações não publicadas, versões não verificadas ou conteúdo extraído diretamente do upstream como substituto de distribuição oficial.
- Se a atualização ainda não estiver disponível, não aguardar indefinidamente nem declarar instalação concluída. Registrar o que falta, de onde virá e quais condições permitirão instalá-la; prosseguir com correções locais independentes e autorizadas.
- Após instalar, verificar a versão ativa, os componentes efetivamente atualizados e o funcionamento integrado. Download, preparação, publicação e instalação são estados distintos.

## 7. Testes e validação

- Reproduzir cada classe de falha comprovada e criar/ampliar testes de regressão correspondentes.
- Validar o fluxo completo Supervisor → LocalWorker → Supervisor, incluindo suficiência e integridade do contexto, execução do escopo, retorno, validação e sinalização de falha.
- Testar delegações de escopo simples e amplo, tarefas com dependências, contexto extenso, informação local recuperável, bloqueios reais e diferentes combinações relevantes de configuração, quando aplicáveis.
- Validar redução de ciclos de esclarecimento, repetição de contexto e retrabalho com métricas disponíveis; estabelecer baseline a partir das evidências, sem inventar metas numéricas.
- Testar geração, atualização, persistência, descoberta e leitura compacta da memória operacional, inclusive após inicialização em contexto/chat novo.
- Executar testes existentes e novos, verificações estáticas, builds e validações pertinentes. Não usar mocks ou sucesso simulado como única comprovação de integração real.
- Registrar limitações quando algum cenário não puder ser reproduzido ou validado; não declarar cobertura ou sucesso sem evidência.

## 8. Relatório de conclusão

Registrar objetivamente:

1. ocorrências inventariadas e evidências sanitizadas;
2. falhas e causas comprovadas, hipóteses descartadas e lacunas remanescentes;
3. pressupostos incorretos identificados no Supervisor e no LocalWorker e respectivas correções;
4. mudanças na estratégia de delegação e resultados observados sobre retrabalho/interações;
5. mecanismo de memória operacional implementado, sua localização, atualização e formato compacto;
6. correções e testes realizados, com rastreabilidade;
7. issue(s) de governança criada(s), link(s) e resultado do encaminhamento excepcional, ou impedimentos;
8. atualização corretiva encontrada, instalada e validada, ou pendência real;
9. riscos residuais, regressões, limitações e dependências externas.

## Critérios de conclusão

- [ ] Interações malsucedidas acessíveis de 13/12/2026 inventariadas sem extrapolar evidências.
- [ ] Causas confirmadas separadas de hipóteses e lacunas.
- [ ] Falhas de delegação excessivamente abrangente/contextual e ciclos de retrabalho avaliados e corrigidos quando comprovados.
- [ ] Pressupostos incorretos do Supervisor e do LocalWorker identificados e corrigidos nos pontos apropriados.
- [ ] Memória operacional determinística, persistente, automática, local/não paga, descobrível e ultrassucinta implementada e validada.
- [ ] Falhas recorrentes alimentam preventivamente delegações, testes e correções futuras deste repositório.
- [ ] Correções autorizadas executadas de forma integrada, segura e compatível.
- [ ] Necessidades normativas encaminhadas por issue no upstream correto, sem implementação direta nesse repositório.
- [ ] Quando criada issue de governança, conversa `Implementar issues acionáveis` acionada ou impedimento documentado; retorno solicitado após implementação, publicação e release.
- [ ] Release de governança, quando ocorrer, incrementa a versão anterior em `0.0.1` e tem publicação efetivamente confirmada.
- [ ] Atualização corretiva instalada somente se oficial, publicada, íntegra e compatível; caso contrário, pendência descrita com precisão.
- [ ] Fluxo Supervisor ↔ LocalWorker e testes pertinentes validados sem regressões introduzidas.
- [ ] Relatório final completo, rastreável e livre de segredos ou dados privados.
