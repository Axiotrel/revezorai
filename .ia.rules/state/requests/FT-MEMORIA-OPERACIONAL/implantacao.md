# Implantação e validação em uso

A primeira revisão funcional, 84958e6, foi publicada. No encerramento do job ativo a fila promoveu seu sucessor antes da cópia e o instalador devolveu a recusa. A revisão 0c94c49 conserva o lock do instalador, distingue essa condição anterior ao efeito e aguarda outra oportunidade. Os controles passaram no Windows PowerShell 5.1 e no PowerShell 7. Os oito avisos ativos verificados até as 23h04 tinham o prefixo integral no turno de suspensão.

Às 23h33 de 13/12, a amostra em uso incluía nove falhas terminais: duas por capacidade de contexto, três por ausência de progresso e quatro por falha do verificador. As sete recusas de admissão continuavam distribuídas nas mesmas quatro classes. Três ocorrências adicionais vieram do runtime anterior à atualização.

| Ocorrência | Etapa e evidência | Providência |
| --- | --- | --- |
| 3254f445d7cd69a8 | Duas consultas e uma edição rejeitadas; alteração aplicada na sequência; o teste independente retornou erro de asserção. | A edição fica disponível para revisão. Exigir aceite no mesmo estado dos arquivos. |
| 13e1fec7d82e1a0b | Após duas leituras, o modelo tentou invocar o verificador reservado, recebeu rejeições, editou e falhou na asserção. | A correção da instrução de edição já publicada cobre a invocação indevida. Verificar o conteúdo da edição separadamente. |
| 147c20278bf84536 | Dois erros iniciais de leitura, listagem e leitura bem-sucedidas; quatro tentativas de comando Git rejeitadas, sem comando exato autorizado. | A descrição da ferramenta oferecia Git para revisão de forma genérica. O executor aceita apenas status e diff. Expor os subcomandos efetivos de Git, Node e npm no schema entregue ao modelo. Preservar o limite de execução. |

## Fechamento de 13 de dezembro

O inventário de São Paulo em `captura-final.json` abrange 15 jobs com atividade no dia. Dez falharam até a meia-noite. Duas falhas foram de capacidade, quatro de progresso e quatro de verificação. Houve sete recusas anteriores à criação do job. O último job que estava em execução na virada concluiu no dia seguinte. Os 13 avisos em turnos de origem auditáveis começaram com o bloco integral do provedor. Um aviso consultado em outro turno foi excluído da verificação de suspensão.

A última falha de progresso, `b4fffe99d51b3d62`, durou 788 segundos e teve quatro compactações. Uma leitura de 4.852 bytes já constava de um checkpoint. No dia completo foram 11 retornos idênticos e 68.580 bytes reexpostos. O recorte anterior das 22h58 continha dez retornos e 63.728 bytes. Os valores descrevem repetição observada com o runtime anterior. A economia efetiva ainda exige medições comparáveis após a instalação.

O instalador oficial confirmou `0c94c49` em uso e atualizou os dois componentes de continuidade. A reindexação encontrou 213 falhas retidas de todo o histórico. Seis hashes do runtime instalado coincidiram com a distribuição. A espera de instalação passou para o ponto imediatamente anterior ao bloqueio. Um teste com transição RUNNING → COMPLETED confirmou no PowerShell 5.1 e no 7 que o Worker pode continuar admitindo trabalho durante a espera.

## Governança e distribuição

A [Issue normativa #21](https://github.com/Axiotrel/agents.md/issues/21) foi encaminhada ao chat responsável e recebeu retorno de publicação. A tag oficial `v0.1.21` aponta para `ce2ef51c1ba07f354b375814b0f65b719a0b2fea`. O SHA-256 do ZIP baixado coincidiu com o digest do GitHub, `d63ea01019fba462cbab1baaa907e76d2f2ad55212007f93f5cb30c9f2a2d94e`. Quatro dos cinco módulos de execução conservaram os hashes. A única alteração normativa da especialização acrescenta ao Supervisor a consulta prévia da memória por modo e o tratamento da instalação legada. O atualizador oficial aplicou os seis arquivos da governança na raiz em `f51212f`. A instalação avulsa em perfil isolado baixou o ZIP da release e validou os cinco hashes dos módulos.
A instalação de uso confirmou a revisão `28a5ae6` e atualizou as duas instalações de continuidade. Os 40 arquivos previstos pelo atualizador e os cinco módulos da governança passaram na conferência SHA-256. O modelo permaneceu `qwen3-coder-next-32k`. Um processo MCP novo descobriu a memória por modo antes do despacho. Para escrita, a consulta retornou cinco classes em 592 caracteres de JSON compacto. A exportação v1 conteve 214 ocorrências históricas e a obtenção do UUID preservou a fila vazia. Essa prova cobre o bootstrap do provedor instalado. A entrega da norma em outro chat do Desktop depende de seu vínculo e hook autorizados.

## Aceite em uso

Os dois despachos usaram inferência local do modelo padrão, o mesmo executor instalado e o mesmo verificador independente. O comando leu da captura congelada as classes e o volume do recorte das 22h58 e verificou o limite de 160 palavras no arquivo gravado. O Supervisor examinou a orientação técnica separadamente.

| Unidade | Execução observada | Resultado e revisão |
| --- | --- | --- |
| Criação do parecer | 229 s. Uma leitura do diagnóstico, uma criação e um teste. 7.290 tokens de entrada e 458 de saída observados pelo Worker. | O arquivo continha as três classes e 63.728 bytes. Tinha 218 palavras e uma afirmação sobre descarte sem evidência. O teste recusou o tamanho e preservou o arquivo. Q8S 5/10 registrado. |
| Revisão do arquivo preservado | 163 s. Uma leitura do parecer, uma escrita e o mesmo teste. 6.102 tokens de entrada e 227 de saída, sem compactação. | O Worker produziu 98 palavras, retirou a hipótese, manteve os números e recebeu `PARECER_OK`, exit 0. Q8S 8/10 registrado. Hash do texto entregue pelo Worker em SHA-256: `5186a7fba554bc92c820884241bc38abc0d4181ed065474348fbad6fb643f41e`. |

Cada recibo foi recebido e revisado uma vez. Nos dois estados Git reportados, o parecer aparecia como arquivo novo e o relatório de implantação como alteração do Supervisor. Nenhum Worker fez commit. O arquivo entregue passou depois por edição de clareza do Supervisor, com nova execução bem-sucedida do verificador na versão a publicar. Durante a preparação da segunda unidade houve uma recusa anterior à criação de job porque o texto vinculado ao hash omitia o marcador de edição validada. O pedido foi corrigido e a exigência ficou explícita no manual.

O resumo instalado passou de sete para oito ocorrências de `VERIFIER_FAILED` em modo de escrita após a primeira tentativa. A recuperação consumiu apenas o parecer já criado. Nenhuma das unidades repetiu uma leitura. O teste demonstra detecção, preservação, recuperação e atualização automática da memória em uso. O caso delimitado não quantifica economia paga nem resolve a comparação de janelas pressionadas em demandas amplas equivalentes. A [Issue de integração #2](https://github.com/Axiotrel/revezorai/issues/2) acompanha essa validação.
