# PROMPT — AUDITORIA, CORREÇÃO E BLINDAGEM DA INTEGRAÇÃO LOCALWORKER

Utilize obrigatoriamente o **Localworker** para inventariar e diagnosticar todas as falhas ocorridas desde a última instalação/atualização deste repositório (data estimada: 13/12; confirmar pelos registros reais).



Investigue causas-raiz, abrangendo falhas, conclusões omitidas, resultados parciais ou insatisfatórios, insuficiências, avaliações negativas, interrupções, problemas de retomada, ineficiências, retrabalho, desperdício de tempo, processamento e recursos pagos, inferências não resolvidas, ausência de blindagens e demais fatores que comprometeram a execução. Examine também a integração: gestão de recursos, persistência de estado, continuidade e recuperação de operações.



**Corrija estruturalmente as causas identificadas**, implemente e valide as soluções localmente, instale-as e publique-as, mantendo a árvore Git limpa, com commits rastreáveis e `push` contínuo.

### Governança e retomada

Se forem necessárias alterações normativas, crie Issue no repositório responsável pela governança. Fica excepcionalmente autorizada a criação de um chat exclusivo no projeto desse repositório para investigar, implementar e publicar a correção em release com incremento `0.0.1`.



Após a correção e publicação, atualize a governança dos repositórios envolvidos e de todos os projetos abertos na GUI do ChatGPT. Projetos já em execução ou aguardando retomada DEVEM atualizar a governança e prosseguir normalmente; os demais DEVEM apenas atualizar para a última versão e interromper a execução, sem serem reativados.

### Autonomia e resiliência operacional

É expressamente proibido exigir ou utilizar consultas, verificações ou acompanhamento contínuo por IA paga para monitorar resultados ou permitir a retomada do Localworker. A continuidade DEVE decorrer de mecanismos automatizados, persistentes e autônomos.



Audite e corrija a supervisão e a reinicialização de servidores, APIs e serviços locais/gratuitos, incluindo Ollama. Congelamentos, encerramentos, `kill` e falhas críticas DEVEM provocar recuperação automática, preservando estado, contexto e resultados, sem duplicações ou retrabalho.

### Critérios objetivos e bloqueantes de conclusão

- [ ] **Inventário completo:** período investigado confirmado por registros; todas as falhas e execuções insatisfatórias identificadas, classificadas e vinculadas às respectivas evidências.
- [ ] **Causas-raiz:** cada ocorrência relevante possui causa identificada, impacto documentado, correção correspondente e evidência de validação. Sintomas apenas contornados NÃO contam como corrigidos.
- [ ] **Correções:** todas as causas identificadas foram corrigidas; nenhuma falha reproduzível que comprometa segurança, integridade, continuidade ou conclusão das operações permanece sem tratamento.
- [ ] **Retomada:** testes reproduzem encerramentos, congelamentos e falhas críticas durante operações reais; os serviços reiniciam automaticamente e as operações retomam do último estado válido, sem perda, duplicação ou reinício indevido do trabalho concluído.
- [ ] **Resiliência:** os mecanismos de supervisão, persistência, recuperação e contingência foram testados repetidamente, inclusive diante de falhas sucessivas e indisponibilidade de dependências.
- [ ] **Autonomia:** a execução e a retomada foram comprovadas sem consultas contínuas ou monitoramento por IA paga.
- [ ] **Validação:** testes determinísticos e reproduzíveis cobrem os cenários corrigidos, suas regressões e os fluxos de recuperação; todos os testes obrigatórios passam, com resultados registrados.
- [ ] **Instalação e publicação:** a solução corrigida foi instalada e validada no ambiente correspondente; o release autorizado foi efetivamente publicado e sua disponibilidade confirmada.
- [ ] **Governança:** eventuais alterações foram registradas em Issues e publicadas; todos os projetos abrangidos receberam a atualização normativa, respeitando a distinção entre projetos ativos, aguardando retomada e inativos.
- [ ] **Git:** alterações estão commitadas e enviadas por `push`, sem modificações pendentes ou alterações alheias indevidamente incorporadas.
- [ ] **Auditoria final:** existe registro rastreável de ocorrências, causas, correções, testes, resultados, releases e pendências.

**Regra de conclusão:** somente declarar concluído quando todos os critérios aplicáveis estiverem comprovados por evidências auditáveis. Qualquer impedimento deve ser identificado com causa, impacto e evidência; conclusão parcial NÃO DEVE ser apresentada como integral.
