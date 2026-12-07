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
