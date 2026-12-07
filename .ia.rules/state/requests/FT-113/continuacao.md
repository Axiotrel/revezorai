# FT-113 · Continuação da integração

Solicitação de 07/12/2026, preservada literalmente.

> conclua totalmente os ajustes/fix necessártios para ficar aderente a absorção.

Aplica-se o contrato “Autoridade e dependência normativa” do RCF. Conferir as entradas de migração, a distribuição consumida e o lançamento real do cliente. O aceite exige preservar as escolhas do perfil, validar a dependência oficial e distinguir atribuição real de um teste com metadados fornecidos pelo harness. A correção da distribuição gerenciada está vinculada a jcempro/agents.md#13.

Complemento de 07/12/2026, preservado literalmente.

> Se houver necessidade de ajuste/corração no agents.d crie issue naquele repositório sem iniciar a implementação das issues. Todas as demais pendencias, que estiverem no escopo deste repositório DEVEM ser resolvidos. A atualização deste repositório deve refletir nos arquivos efetivos da integração instalados fora do repositório.

O instalador atualizou o Worker e o marcador do perfil em uso. A conferência por SHA-256 cobriu os 35 arquivos do runtime e os cinco módulos da dependência. O MCP confirmou o registro. O controle de migração confirmou a preservação das configurações e o hash do `config.toml` foi preservado. O cliente descobriu o hook da conversa em `hooks/list`, habilitado, com `trustStatus=untrusted`. A aprovação pessoal e o evento real continuam pendentes.

As duas instalações opcionais de continuidade estão pausadas. O vínculo de conta gravado diverge do retornado pelo cliente em ambas. A tentativa anterior à correção chegou à cópia de arquivos da primeira instalação antes de recusar a conta. A correção antecipa a verificação ao primeiro efeito no destino. A prova com destino temporário, conta divergente e API do cliente confirmou preservação dos bytes e ausência de novos arquivos. A atualização das duas cópias de recuperação depende de confirmar a conta vinculada.

Complemento da retomada das instalações em 07/12/2026:

> Investigue a divergência nas duas instalações e corrija a verificação para reconhecer a conta original mesmo se o plano ou o nome do workspace mudou. Reative a continuidade somente onde confirmar que é a mesma conta. COnclua e torne tudo funcional.
>
> O projeto/repositório DEVE ser independete do tipo de plano, ou seja, a gestão disso não é atribuição deste repositório, que apenas implementa a integração e reinvoca automatizados, garantindo a continuidade da execuição.

A API e o histórico nativos permitiram reproduzir o recibo legado com metadados observados antes da mudança de plano. Os dois chats estavam arquivados. Os IDs de criador do blog coincidiram com o usuário e a conta autenticados. O instalador migrou esse vínculo, preservou a chave dos eventos e verificou os hashes da distribuição e da recuperação. O outro chat divergiu nos dois IDs e permaneceu pausado. A suíte da integração e o teste isolado de retomada, recusa de conta divergente e arquivamento passaram. A ativação do perfil migrado depende da restauração explícita do chat arquivado.

## Adoção da v0.1.16 em 07/12/2026

> Nova versão de agents.md foi lançada resolvendo as issues. Atualize a governança e continue concluindo a adequação.

O atualizador publicou o commit `f6a97e8`. O verificador aceitou 164 arquivos e 47 nós normativos. O Worker, o marcador global do Supervisor e a recuperação do perfil de titularidade confirmada usam a revisão `da36c22404a67037c17de922464a661a0265cdf1`. Os cinco módulos coincidiram com os blobs da tag. A suíte completa passou. O cliente recebeu o marcador atualizado. A entrega das normas por evento real aguarda confiança no hook do Desktop.

A migração de estado preserva as quatro entradas do commit `f6a97e8`. As referências da fila apontavam para o mesmo pedido por caminhos relativos diferentes. Na retomada, a cópia da raiz de governança já incorporava a conclusão da Issue 1, a atualização do perfil e o andamento da FT-113.

| Entrada antes da migração | Blob original | Destino |
| --- | --- | --- |
| `TODO.ia.md` | `b8a3cc163d1c4a6e9cd69e13e84dff3dc8e0ef7f` | Fila ativa na raiz |
| `.ia.rules/state/TODO.ia.md` | `fd1b18c3fef3399c5c8261be2dc87f24532b8edb` | Histórico íntegro em `state/TODO.pre-v0.1.16.md` |
| `.ia.rules/continue.ia` | `5aa91d11a79e26d9d97b652cf863d009650a864b` | Retomada ativa, com resultado da atualização |
| `.ia.rules/state/continue.ia` | `e5ee670b2f6a0157f8199a2e5d8b7c6fbd3e6b5e` | Histórico íntegro em `state/continue.pre-v0.1.16.txt` |

O índice gerado pelo migrador determina a fila e a retomada operacionais. A referência antiga do cabeçalho protegido é objeto da [Issue 15](https://github.com/jcempro/agents.md/issues/15).

## Aceite no Desktop

Pedido de 07/12/2026, no mesmo chat da instalação:

> Verifique novamente se o Desktop reconhece o SessionStart como confiável e se entregou as normas nesta retomada. Se ambos estiverem confirmados, conclua a FT-113 e sincronize o repositório.

A consulta nativa `hooks/list` retornou o evento `sessionStart` com `enabled=true` e `trustStatus=trusted`. O comando registrado aponta para `governance.mjs` e identifica este chat e a raiz física do repositório.

Em 07/12/2026 às 13h20min13s (Brasília), a mensagem de contexto do anfitrião imediatamente anterior ao pedido continha integralmente `shared.md` e `supervisor.md`. A conferência usou o registro desta retomada e comparou cada texto com o módulo da instalação oficial v0.1.16, uniformizando quebras de linha e desconsiderando espaços nas extremidades. Os dois textos coincidiram. A evidência de entrega é a própria mensagem recebida pelo Supervisor.

Com as duas condições de aceite verificadas, a FT-113 foi concluída e retirada da fila ativa.
