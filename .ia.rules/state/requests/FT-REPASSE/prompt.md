# Repasse Supervisor ↔ LocalWorker · rastreabilidade e retomada

> A integração Supervisor ↔ LocalWorker DEVE garantir que **TODO repasse seguido de suspensão/encerramento da execução do Supervisor para posterior retomada** apresente, obrigatoriamente, em sua mensagem final:
>
> 1. **Monitoramento:** link real e funcional para a interface web do servidor local de acompanhamento (`localserver`), obtido da configuração/estado efetivo, sem inventar endereços.
> 2. **Estado e pendências:** descrição **ultrassucinta, explícita e completa** do trabalho em execução e de **TODAS as pendências até a conclusão definitiva**. Quando necessário, organizar hierarquicamente: objetivo global → objetivo imediato → ação atual, sem prolixidade nem omissões.
> 3. **Distinção temporal obrigatória:** apresentar **separadamente**:
>    - **Retomada anterior:** ação retomada, resultado efetivamente alcançado, estado de conclusão e pendências remanescentes.
>    - **Novo repasse:** solicitação imediatamente delegada ao LocalWorker, objetivo, ação atual e pendências até sua conclusão.
>
> **REGRAS INVIOLÁVEIS:** distinguir trabalho concluído, em execução e pendente; preservar continuidade, rastreabilidade e contexto suficiente para retomada inequívoca; NÃO confundir delegação com execução concluída, omitir pendências, presumir resultados ou gerar links fictícios.
>
> **ACEITE:** nenhum repasse com suspensão do Supervisor é considerado conforme sem **link de acompanhamento, estado anterior e nova delegação claramente separados, com visão completa e concisa das pendências até a conclusão definitiva**.
>
> Aplique normativamente e implemente.

Base aprovada da integração: `0a7714c`. O exemplo humano evidencia a omissão do monitor e de pendências específicas na mensagem final. O RCF governa o recibo do provedor e a validação do turno; a norma distribuída do Supervisor foi encaminhada ao [mantenedor](https://github.com/jcempro/agents.md/issues/16). A instalação deve preservar a confiança do SessionStart e submeter o novo hook ao controle nativo do cliente.

## Verificação

O teste `constructor/test-handoff.mjs` usa os endpoints MCP de criação e estado, um processo de Worker inerte, persistência por job e o servidor HTTP do monitor em porta de teste. Confere o primeiro despacho, a retomada com saldo anterior, a recuperação sem criar outro job, a resposta ocupada, o isolamento do turno e os dois links. Verifica a recusa da mensagem incompleta, de link divergente, de página inacessível e de despacho sem recibo. O Supervisor responde pela correção dos fatos informados e pela cobertura da fila.

Na instalação em uso, `hooks/list` informou `SessionStart` habilitado e confiável e `Stop` habilitado com `trustStatus=untrusted`. A validação de uma mensagem pelo evento real depende da revisão pessoal do novo hook e do próximo repasse. A norma oficial comum segue em jcempro/agents.md#16.
