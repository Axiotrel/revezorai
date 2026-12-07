# Conciliação do TODO — 2026-11-27

## Revisão do upstream em 01/12/2026

| Issue | Decisão | Evidência |
| --- | --- | --- |
| [#1 — releituras e identidade do modelo](https://github.com/JeanCarloEM/gpt-localworker/issues/1) | Critério diagnóstico atendido em 07/12/2026. A edição e o teste foram reproduzidos com inferência Ollama real no runner distribuído e com entrega ao Desktop isolada. | Caso C1, dois arquivos lidos, uma escrita, um comando de validação e 13/13 verificações aprovadas. O recibo registrou `qwen3-coder-next-32k`, o digest observado com prefixo `1176c827e1b7` e contexto de 32.768. No caso N2, os pedidos de excertos já entregues ocorreram nos passos 2 e 4, antes da única compactação. O passo 6 releu o requisito e a guarda encerrou o job sem edição. A compactação não explica os pedidos anteriores. Sua influência sobre a releitura posterior permanece indeterminada. |
| [#2 — governança do escalonamento](https://github.com/JeanCarloEM/gpt-localworker/issues/2#issuecomment-7301399287) | Resolvida na norma e no texto de retomada. | ba6845f e e84de67. A mensagem distingue quatro causas e exige evidência e consulta a duplicatas na fonte. Os testes exercitaram a mensagem nos dois estados terminais e a recusa a remotos divergentes. |
| [#3 — busca parcial](https://github.com/JeanCarloEM/gpt-localworker/issues/3#issuecomment-7301399726) | Resolvida na busca distribuída. | ba6845f. O teste observou que a próxima subárvore sequer foi visitada ao atingir o limite e distinguiu ausência de ocorrência e cobertura parcial. |

O comando `npm test` verificou a governança instalada neste checkout (160 arquivos, 45 nós normativos), a paridade de 53 artefatos e as regressões de busca, instrumentação, contexto, estagnação, retomada e recibos. As duas projeções do TODO mantêm o aceite pendente. Uma comparação textual com normalização de fim de linha encontrou diferenças entre a distribuição e os quatro módulos locais de uso (`worker-core`, `worker-runner`, `delivery` e `evidence-rendering`). A instalação externa ficou preservada. O teste de protocolo e a medição offline dispensaram inferência real. Para avaliar a economia financeira e autonomia em UX ainda faltam demandas pareadas, qualidade equivalente e custo atribuível.

## Resultado da revisão de 30/11/2026

Os 453 registros da captura de 23/10 foram examinados. Os 26 que faltavam têm avaliações individuais em [revisões dos jobs](audit-review-2026-10-23.md). A captura inclui 260 conclusões técnicas, 192 falhas e o coletor que ainda estava ativo naquele instante. O recibo posterior do coletor confirma a conclusão. Um cancelado foi excluído na origem. A contagem cobre este conjunto fixo, incluindo fixtures.

**Achado econômico.** As 156 sequências determinísticas terminais somaram zero tokens locais de entrada e saída em 156 medições. Entre os outros 296 terminais, há 14.500.438 tokens de entrada em 209 registros e 327.023 de saída em 231. A duração acumulada observada é de 4.387.472 ms em 156 sequências e 215.371.428 ms em 276 outros registros. As demandas e as amostras são diferentes. A captura não contém cobranças por turno nem uma execução direta pareada com o mesmo pedido e critério de aceite. A diferença de custo pago permanece indeterminada.

Para reproduzir esses números, execute `node constructor/audit-observed-usage.mts <inventory.json>` com a captura privada. O extrator lê apenas o arquivo informado, identifica os bytes por SHA-256 e publica o denominador de cada métrica. Um resultado ausente permanece nulo. A classificação por sequência vem do pedido. O grupo restante inclui falhas anteriores à inferência.

| Critério do TODO | Evidência e decisão |
| --- | --- |
| 1. Causa-raiz | Auditoria da captura concluída. A autorização sem comando obrigatório, a perda da última resposta em compactação, a busca ampla e o aceite baseado em status têm exemplos e correções identificáveis. Em 76db6458 faltou a seção PACKAGE do stdout. Em a60ede90 o parecer contou três referências onde o par fornecido contém quatro linhas e cinco pares de itálicos. O custo pago permanece sem medida. |
| 2. Papéis e qualidade | fa74c6a7 comprova uma escrita autônoma verificada. Já dd32ddda e c36bc980 comprovam execução de patches preparados pelo supervisor. Os registros de QR comprovam decodificação e cópia com mocks. Design final, navegador real e predominância da implementação autônoma continuam sem demonstração representativa. |
| 3. Operações determinísticas | O extrator acima e a conciliação dos 26 casos rodaram diretamente. A separação entre inferência e comando é verificável nos 156 casos. A existência histórica de comandos roteados pelo runner mostra por que zero inferência local, isoladamente, não comprova economia de supervisão ou roteamento direto universal. |
| 4. Camadas e recuperação | bec20b0f levou 3.642 s e 267.449 tokens locais de entrada acumulados em várias chamadas. A matriz foi reutilizada. fd42015d restringiu os caminhos e produziu evidência complementar em 7 s com zero tokens locais, mas também truncou parte da saída. São etapas distintas da recuperação. A correção atual da busca interrompe a enumeração quando já encontrou o número solicitado de ocorrências. |
| 5. Recursos | Em fa74c6a7, a VRAM livre caiu a 936 MiB para reserva de 1.229 MiB. A descarga registrada na linha 8 foi seguida de escrita válida e verificação. Em eb04e73d, a espera e a liberação do modelo por pressão de RAM antecederam a conclusão. Em 1fcd7db4 houve três mutações e o limite de 40 ciclos encerrou o job como incompleto. Estes casos demonstram continuidade sob pressão e distinguem limite de ciclos de OOM. Não há medição de paginação nestes casos. |
| 6. Diagnóstico | O novo resultado da busca informa diretórios ou arquivos inacessíveis, limite de tamanho, de arquivos e de ocorrências. A fixture cobre ausência real, leitura parcial, respeito a diretórios excluídos e entrega de instruções aplicáveis. Nos retornos históricos permanecem omissões observáveis de fonte, limite e próxima ação. Em 3e4b369c a análise dos logs permitiu corrigir a classificação inicial de qualidade. |
| 7. Aceite | Há evidência progressiva de extração literal, escrita, testes de decodificação com dados reais e integração dos ativos com preservação financeira. D8O foi validado antes desta retomada com stdout/stderr e índice verificáveis. Os casos de truncamento histórico continuam reprovados onde a integridade foi pedida. O novo teste não mede a sessão instalada, a experiência visual final nem o custo pago. |

**Comparação financeira pendente.** Para calcular a diferença, os dois percursos precisam começar com a mesma entrada e critério de aceite. É preciso vincular a cada um a medição faturada do planejamento, preparação, execução, diagnóstico, revisões e correções até aceite equivalente. Registrar também duração, tentativas, intervenções, defeitos e resultado do teste independente. Com faturamento completo de ambos, subtrair o custo direto do assistido na mesma moeda. Um percurso rejeitado, incompleto ou sem medição fica identificado separadamente. Cobrança mensal sem atribuição por demanda também não resolve a comparação.

A alternativa autorizada em 30/11 foi implementar um [medidor local do supervisor](medicao-supervisor.md). Duas leituras reais deste chat, em 70.341 ms, registraram 28.571.592 e 29.151.651 tokens na coluna agregada do cliente. O comando `delta` calculou 580.059. Este intervalo de desenvolvimento valida a leitura e a subtração. Não cobre uma demanda inteira nem estabelece faturamento ou uma comparação entre modalidades. O teste de comparação usa saldos conhecidos e rejeita pares com outra demanda, mudança de identidade, intervalos sobrepostos e reset do contador.

A correção da busca está na fonte e nos espelhos de distribuição deste repositório. O teste chama somente a função de busca em diretório temporário. O ensaio de escrita, os registros sob pressão e a validação instalada D8O citados acima são históricos. A solicitação de 30/11 determinou execução direta, sem novos jobs ou ensaio ao vivo do serviço. O aceite global continua aberto.

O RCF, a norma distribuível e o texto de retomada passaram a priorizar a execução direta gratuita. O teste da mensagem exercita os estados COMPLETED e FAILED sem disparar callbacks. A busca e a medição passaram nos quatro testes locais. A minuta da [Issue sobre o inventário parcial](issue-busca-parcial.md) reúne os tempos e a reprodução. O limite temporário da revisão automática foi superado. A [Issue #3](https://github.com/JeanCarloEM/gpt-localworker/issues/3) registra o caso no repositório-fonte. O hook de commit confere as URLs de leitura e publicação do remoto da branch. Nos consumidores, o diagnóstico permanece no projeto corrente. Em falhas do runner, error.txt inclui a fase, as últimas oito ações com resultado, a contagem de ações omitidas e as medidas de capacidade disponíveis.

## Avaliação inicial de 27/11/2026

Fonte: `TODO.ia.md`; solicitação e vínculo em `.ia.rules/state/requests/FT-AUDIT-TODO-20261127/`. A tabela abaixo preserva o estado da avaliação inicial.

| Critério | Evidência aproveitada | Pendência de comprovação |
| --- | --- | --- |
| 1. Causa-raiz | Classes C1/C5/C6/C9 documentam perdas de contexto, erros de ferramentas, evidência insuficiente e macrodelegação. Nesta execução houve expansão indevida de leitura e conclusões semânticas insuficientes. | Concluir a cobertura histórica pendente e confrontar requisitos, entregas, retrabalho e custo; não atribuir todos os defeitos a uma causa única. |
| 2. Papéis, comunicação e qualidade | C9 descreve divisão supervisor/Worker, tradução de nomenclatura, preflight e segmentação. | Comprovar aplicação, comunicação concisa, qualidade de código/UX e economia total. Documento de papéis não comprova execução adequada. |
| 3. Determinismo versus cognição | C2 documenta comandos obrigatórios e sequência sem inferência; coleta mecânica continua separável da análise. | Demonstrar uso representativo de scripts reutilizáveis e custo do fluxo completo. Não criar jobs de inferência para contagens ou extração objetiva. |
| 4. Camadas e recuperação | C1/C9 documentam checkpoints, contexto e nova unidade materialmente corrigida. A unidade inicial deste chat foi segmentada, sem reinício. | Comprovar autonomia, adequação contextual e recuperação em demandas representativas, sem converter deficiência local em fallback pago. |
| 5. Recursos | Duas amostras `resource_budget` do job3e4b369c registram reservas de CPU/RAM/VRAM; HTTP400 registra limite de contexto. C1 documenta preservação de checkpoint. | Essas amostras não provam OOM, saturação, continuidade sob carga, paginação ou concorrência. Não prometer suporte ausente nem provocar carga destrutiva. |
| 6. Diagnósticos | C5 distingue classes de erro; C6 registra leituras, argumentos e recibos. O log da falha inicial permitiu localizar estágio e expansão. | Comprovar, em cada classe pertinente, tentativa/efeito, causa, leitura desnecessária, impedimento, alternativa, resultado e desbloqueio. |
| 7. Aceite | Revisões deste chat recusaram falso aceite e registraram Q8S. C10 distingue entrega e conclusão; o relato Q8S trata instalação do mecanismo. | Faltam evidências globais de regressão, demandas progressivas, custo pago total e baseline comparável. Instalação Q8S não comprova segregação operacional ou aceite global. |

## Retornos examinados

| Job | Q8S final | Aceite do microescopo |
| --- | ---: | --- |
| 3e4b369c | 3, revisão2 | Não entregou análise; leitura indevida seguida de CONTEXT_CAPACITY. A avaliação inicial8 foi corrigida após evidência dos logs. |
| 90313192 | 8 | Critério3: contribuição documental delimitada; sem prova operacional integral. |
| 18b92746 | 6 | Critérios1/4: mapeamento parcial; rótulos comprovado rejeitados e trecho cortado desconsiderado. |
| 8856c8cd | 3 | Critérios2/6 não aceitos: omissões, cópia de instruções e texto corrompido. |
| 8e7e87a9 | 6 | Catálogo2/6 aproveitado com correções de falsos negativos C9/comunicação, C5/classes e C6/leituras-evidências. |
| 9b055e7a | 6 | Catálogo5/7 aproveitado com ressalvas: C1 não comprova reservas; BUDGET não comprova continuidade; Q8S_INSTALL não comprova segregação operacional. |

Todos os resultados foram consultados uma única vez; notas confirmadas por `local_review`. Nas cinco últimas unidades, o runtime registra zero leituras, comandos e commits do Worker. Foram análises, sem obrigação de implementação. O Git determinístico registra alterações do supervisor e a alteração herdada em `constructor/audit-remaining-failure-plan.md`; não indica commit do Worker.

## Ordem de continuidade

1. Retomar a captura histórica fixa com avaliações e aceites já existentes. O último relatório consultado registra C62S; o plano prepara C63E e declara421/453,32pendentes naquela captura. Isso não é contagem dos jobs atuais. Não recapturar recursivamente os próprios auditores.
2. Executar extração objetiva preparada diretamente, após conferir fonte/argv/efeitos; delegar somente o confronto cognitivo pequeno entre pedido, implementação e prova histórica. Não executar o código ou testes históricos capturados.
3. Consolidar causas e lacunas somente após a cobertura pertinente; especificar correções e validação progressiva sustentadas pelos achados. Alteração de RCF/Norma/código deve respeitar as fases e autorizações aplicáveis.
4. Preservar o TODO até prova dos critérios e validação humana. A migração legada para o estado canônico exige matriz e preservação próprias; este relatório não cria uma segunda lista autoritativa.

O primeiro plano foi enviado em b222a8c. Commit/push dos handoffs posteriores está bloqueado pelo auto-review, que identificou envio ao remoto pelo hook; nenhuma tentativa de contorno foi feita. Os documentos permanecem locais. Compactação N7C indisponível por ausência de rota nativa/telemetria autoritativa; não foi alegada execução.

Atualização C63E: fonte predecessora e cinco documentos conferidos por SHA256; revisão de fd51d644 incorporada. Cobertura da captura fixa passa a422/453,31pendentes, sem incluir automaticamente novos auditores. Q8S7rev1 para0828ead3; aceite apenas do teste histórico incremental. Próximo caso:ef423bba, encerramento documental com validação humana pendente. TODO global permanece aberto.

Atualização C64: revisão do encerramento técnico ef423bba incorporada; baseline canônico anterior sustenta somente a comparação dos segmentos de outrasFTs no continue. Validação humana/gate global pendentes. Q8S7rev1 para59f04234. Cobertura423/453,30pendentes na captura fixa; próximo cb040a56/FT107U3D1. TODO global aberto.

## Checkpoint C65 2026-11-27

ad14fce5 recebidoUMAvez/Q8S7rev1; cb040a56 incorporado com aceite local derivacao/testes e origem mista de expectativas. Matriz/composicao/contrato integral/UX/FT107 nao concluidos. Proximo candidato dependente bb98c72d U3D2: biblioteca madura injetada, H/Byte, limite dimensional e teste dos cinco payloads; pacote c66-u3d2-evidence.json ja extraido sem executar historico.

Cobertura424/453,29pendentes na captura fixa; coverage-reconciliation-2026-11-27-c65.json SHA700236e4f4d99f711b25040e4bad5843a7ab577f537d9bf2f6bed33b55bb6254. Cinco fontes/predecessor/conjuntos conferidos; sem recaptura dos auditores. TODOglobalpendente, sem codigo historico executado. Commit/pushbloqueadoauto-review, sem contorno.

## Checkpoint C66 2026-11-27

66180b1d recebidoUMAvez/Q8S8rev1; bb98c72d incorporado com aceite do adaptador/cinco matrizes byte exact. Guarda dimensional implementada, negativo nao demonstrado; composicao/UI/FT107 pendentes. Proximo bb93446f U4B: funcoes reutilizaveis de copia/encurtamento/PNG, mocks Clipboard/toBlob e ausencia de UI/clipboard real. Pacote c67-u4b-evidence.json extraido sem executar historico.

Cobertura425/453,28pendentes na captura fixa; coverage-reconciliation-2026-11-27-c66.json SHA7ce3c893940506e5d2ba58db185fa8c7b0621c030dc7482cb61a8e9abfadec6b. Cinco fontes/predecessor/conjuntos conferidos; sem recaptura dos auditores. TODOglobalpendente, sem codigo historico executado. Commit/pushbloqueadoauto-review, sem contorno.

## Checkpoint C67 2026-11-27

28b1e5c2 recebidoUMAvez/Q8S7rev1; bb93446f incorporado: helpers/mocks e origem mista de expectativas, sem APIs/UI reais. Proximo da2d7453/U4C1b: tres GET exatos pinados apos filtro por prefixo excessivo; somente aquisicao de candidatos/licenca e metadata, sem integracao/publicacao. Pacote c68-u4c1b-evidence.json ja extraido, sem downloads ou codigo historico.

Cobertura426/453,27pendentes na captura fixa; coverage-reconciliation-2026-11-27-c67.json SHAacd19674bc1ca500b4edc49695c30fa38b28978291ce4479d04a51b7ad60be8a. Cinco fontes/predecessor/conjuntos conferidos; sem recaptura dos auditores. TODOglobalpendente, sem codigo historico executado. Commit/pushbloqueadoauto-review, sem contorno.

## Checkpoint C68 2026-11-27

7d35f3d2 recebidoUMAvez/Q8S7rev1; da2d7453 incorporado como aquisicao pinada limitada. Supervisor acrescenta provas omitidas de commit/tresGET/PNG128/sem_discovery. Proximo d86bae63/U4E2: instalar somente ecash/tron pinados, catalogo4 e compartilhamento XEC/moeda-rede/BTTC-redeTRON, financeiro e atribuicoes; BNB/BitTorrent excluidos. Pacote c69-u4e2-evidence.json extraido sem executar historico.

Cobertura427/453,26pendentes na captura fixa; coverage-reconciliation-2026-11-27-c68.json SHAa4ad9fe2384564a0dedaeb86f218066aad551aba4132ebf077df71c29eab30d8. Cinco fontes/predecessor/conjuntos conferidos; sem recaptura dos auditores. TODOglobalpendente, sem codigo historico executado. Commit/pushbloqueadoauto-review, sem contorno.
