# PROMPT BLOQUEANTE — GOVERNANÇA NORMATIVA, COMPARTIMENTALIZAÇÃO E PREPARAÇÃO PARA ABSORÇÃO PELO AGENTS.MD

Execute as verificações, correções e adequações abaixo, inspecionando o estado real do repositório, suas normas, implementações, dependências e histórico. NÃO presuma estruturas, comportamentos, integrações ou mecanismos não comprovados.

## 1. ISSUE #1 — VERIFICAÇÃO DO ACEITE

Verifique se, após a correção, já ocorreu um **despacho real pelo repositório consumidor**, examinando as evidências disponíveis.

Confirme:
- Se o consumidor efetivamente despachou a solicitação após a correção.
- Se a execução foi concluída sem releituras desnecessárias.
- Se o teste previsto foi efetivamente executado e aprovado.
- Se o comportamento esperado foi comprovado no consumidor, não apenas no repositório de origem.

Se a falha persistir, identifique sua causa, corrija-a e repita a validação. **Somente com o aceite integralmente comprovado**, atualize a Issue #1 com as evidências e encerre-a. Sem comprovação, mantenha-a aberta, explicitando o impedimento.

## 2. AUTORIDADE NORMATIVA E COMPARTIMENTALIZAÇÃO

O repositório `https://github.com/jcempro/agents.md` passa a ser a autoridade responsável pela evolução, manutenção e governança das normas genéricas e reutilizáveis de `AGENTS.md` e seus componentes.

Este repositório permanece responsável pela implementação, integração e testes de sua própria funcionalidade, mas NÃO DEVE duplicar, expandir ou implementar normas que pertençam ao escopo reutilizável daquele projeto.

### 2.1. Encaminhamento obrigatório

Qualquer correção, aprimoramento, expansão ou evolução deste projeto que exija alteração de normas ou assets sob responsabilidade do `agents.md` DEVE ser encaminhada exclusivamente àquele repositório, mediante Issue ou item em `TODO.IA.md`, conforme apropriado.

A solicitação DEVE conter, de maneira sucinta, mas suficiente para análise e execução independente:

- Contexto e problema real, com evidências verificáveis.
- Norma, contrato ou responsabilidade que fundamenta a necessidade de alteração.
- Relação explícita entre a necessidade deste projeto e o escopo normativo do `agents.md`, demonstrando por que a evolução compete àquele repositório.
- Causas, omissões, insuficiências, erros ou falhas identificados.
- Comportamento atual e pretendido, impacto e finalidade da alteração.
- Possíveis soluções e implementações normativas, com recomendação tecnicamente fundamentada.
- Dependências, restrições, critérios de aceite e demais informações necessárias.

**A justificativa de pertencimento ao escopo é obrigatória:** não basta relatar uma necessidade local. Deve ficar inequívoco por que a norma reutilizável precisa evoluir no repositório central.

Criar Issues ou itens de TODO **somente quando houver necessidade real de evolução daquele projeto dentro de sua finalidade e responsabilidade**. NÃO encaminhar solicitações exclusivamente locais nem transferir ao `agents.md` responsabilidades de implementação da integração.

É PROIBIDO expor senhas, tokens ou outros dados sensíveis.

### 2.2. Normas especializadas locais — exceção restrita

Este repositório NÃO DEVE reproduzir normas genéricas ou reutilizáveis de agentes já centralizadas no `agents.md`.

Excepcionalmente, PODE manter normas locais quando forem simultaneamente específicas deste projeto, não reutilizáveis e incompatíveis com o escopo normativo central.

Nesse caso, utilizar os mecanismos de especialização formalmente disponíveis, como `AGENTS.local.md` ou equivalentes, **somente após verificar sua existência, finalidade, precedência e funcionamento real**. NÃO inventar hooks nem mecanismos de carregamento.

## 3. ADEQUAÇÃO DO RCF E IMPLEMENTAÇÃO

Normatize rigorosamente as regras anteriores no RCF e implemente as adequações correspondentes neste repositório.

- Estabelecer claramente a divisão de autoridade e responsabilidades entre os projetos.
- Eliminar normas, scripts e assets cuja responsabilidade tenha sido efetivamente transferida, sem remover dependências ainda necessárias.
- Preservar mecanismos de integração, identificação, descoberta, carregamento e execução que continuem sendo responsabilidade local.
- Substituir duplicações por dependências, referências ou mecanismos de integração válidos.
- Garantir que necessidades normativas reutilizáveis sejam encaminhadas ao repositório central, enquanto correções exclusivamente funcionais da integração permaneçam aqui.
- Atualizar referências, configurações, workflows, testes e documentação afetados.
- Não considerar uma funcionalidade absorvida apenas por sua documentação: verificar sua disponibilidade e funcionamento efetivos.

## 4. PREPARAÇÃO PARA ABSORÇÃO FUTURA

**Todo o repositório DEVE ser evoluído desde já para permitir sua futura absorção integral pelo projeto `https://github.com/jcempro/agents.md`**, caso essa decisão venha a ser adotada.

Preparar sua arquitetura e organização para extração e integração como módulo, cenário, biblioteca, skill, submódulos ou mecanismo tecnicamente equivalente, conforme a arquitetura que o repositório central efetivamente adotar.

- Modularizar responsabilidades, interfaces, configurações e dependências.
- Reduzir acoplamentos com estruturas exclusivas do repositório atual.
- Evitar duplicação de capacidades, normas, ferramentas e mecanismos já disponíveis no projeto central.
- Manter contratos e interfaces explícitos, reutilizáveis e facilmente integráveis.
- Alinhar organização, documentação, nomenclatura, funcionamento e metodologia às características arquiteturais e operacionais do `agents.md`.
- Preservar a autonomia funcional atual enquanto a absorção não ocorrer.

NÃO implementar prematuramente uma integração, abstração ou arquitetura hipotética. Preparar a compatibilidade com base nas características reais do projeto central, evitando complexidade sem benefício demonstrável.

## 5. VALIDAÇÃO E ACEITE

Antes de concluir:

1. Confirmar o resultado da Issue #1 conforme evidências reais do consumidor.
2. Verificar que nenhuma norma reutilizável foi indevidamente duplicada ou implementada localmente.
3. Confirmar que as necessidades normativas transferidas possuem encaminhamento completo e tecnicamente fundamentado.
4. Verificar que normas especializadas locais respeitam os mecanismos formais de extensão.
5. Validar a remoção de recursos absorvidos sem comprometer a integração.
6. Testar mecanismos de descoberta, carregamento, identificação de papéis e execução efetiva.
7. Confirmar que a arquitetura permanece funcional e preparada para futura absorção.
8. Verificar o RCF, implementações, referências, documentação e testes quanto a inconsistências e regressões.

**CRITÉRIO ABSOLUTO:** o `agents.md` governa e evolui as normas e capacidades genéricas reutilizáveis; este repositório implementa e testa sua integração, mantendo apenas especializações e responsabilidades próprias. Toda evolução futura DEVE respeitar essa separação e permanecer preparada para eventual absorção integral, sem duplicações, perda funcional ou acoplamento desnecessário.