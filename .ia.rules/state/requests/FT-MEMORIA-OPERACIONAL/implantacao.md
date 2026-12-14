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
