# [UI/ENHANCEMENT] Aprimorar o painel de acompanhamento com navegação iconificada e componentes reutilizáveis

## Objetivo

Aprimorar a estrutura, a navegação e os recursos visuais do painel de acompanhamento, priorizando componentes e bibliotecas open source, mantidos e seguros, para reduzir esforço de implementação e facilitar sua evolução, sem duplicar ou reimplementar funcionalidades existentes desnecessariamente.

## Requisitos

### 1. Cabeçalho e navegação

O painel DEVE possuir cabeçalho próprio, com navegação iconificada e acessível para as seguintes áreas:

- **Histórico:** consultar jobs anteriormente executados.
- **Em andamento:** acompanhar jobs atualmente em execução.
- **Enfileirados:** visualizar jobs aguardando execução.

A navegação DEVE permitir identificar inequivocamente cada área, seu estado de seleção e os respectivos conteúdos, mantendo consistência visual e funcional.

### 2. Bibliotecas e componentes de UI

1. Priorizar bibliotecas open source, ativamente mantidas, seguras e adequadas ao projeto, especialmente para componentes visuais, iconografia, estilização, controles, inputs e botões.
2. Reutilizar e aprimorar componentes e mecanismos existentes. NÃO reimplementar funcionalidades já disponíveis, salvo quando houver justificativa técnica fundamentada para migração integral.
3. Avaliar, sem imposição arbitrária, tecnologias e bibliotecas como:
   - TypeScript e TSX;
   - SCSS;
   - Preact.js e Vite;
   - Font Awesome e outras fontes ou bibliotecas de ícones;
   - Bibliotecas de componentes visuais pré-fabricados, incluindo inputs, botões e controles.
4. Priorizar componentes reutilizáveis, acessíveis, configuráveis e extensíveis, reduzindo código próprio desnecessário e facilitando futuras ampliações do painel.
5. Verificar compatibilidade, manutenção, segurança, dependências, licenciamento e impacto efetivo de cada biblioteca antes de sua adoção.

### 3. Otimização do build e dos recursos

1. A inclusão de bibliotecas no ambiente de desenvolvimento NÃO DEVE implicar a distribuição integral de seus recursos quando apenas parte deles for utilizada.
2. O build de produção DEVE aplicar otimização agressiva, incluindo tree-shaking, eliminação de código e estilos não utilizados e seleção granular de componentes e assets.
3. Distribuir exclusivamente os componentes, ícones, fontes, estilos e demais recursos efetivamente utilizados pelo painel.
4. Reduzir tamanho dos artefatos, quantidade de requisições e consumo de banda, evitando carregamento de recursos desnecessários.
5. Exemplo: a utilização de Font Awesome NÃO DEVE incluir toda a coleção de ícones no build quando apenas alguns forem utilizados; somente os ícones efetivamente referenciados DEVEM integrar a distribuição.
6. Qualquer aumento relevante de payload ou requisições DEVE possuir justificativa técnica.

### 4. Preservação e integração

- Preservar os mecanismos e funcionalidades existentes do painel.
- Integrar a navegação e os componentes ao funcionamento real dos jobs, evitando indicadores ou conteúdos meramente visuais e desconectados do estado operacional.
- Evitar duplicações, regressões e migrações tecnológicas sem justificativa.

## Critérios de aceite

- [ ] Painel possui cabeçalho com navegação iconificada para histórico, jobs em andamento e jobs enfileirados.
- [ ] Navegação e conteúdos correspondem aos estados reais dos jobs.
- [ ] Bibliotecas e componentes open source adequados foram avaliados e priorizados.
- [ ] Recursos existentes foram reutilizados, sem reimplementação desnecessária.
- [ ] Componentes são reutilizáveis, acessíveis e extensíveis.
- [ ] Build de produção contém somente os componentes, ícones, estilos e assets efetivamente utilizados.
- [ ] Tree-shaking e demais otimizações eliminam recursos não utilizados.
- [ ] Tamanho dos artefatos e quantidade de requisições permanecem otimizados, sem aumento injustificado de consumo.
- [ ] Segurança, manutenção, compatibilidade e licenciamento das dependências foram verificados.
- [ ] Implementação validada sem regressões nas funcionalidades existentes.