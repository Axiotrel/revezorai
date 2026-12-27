# Prevenção de falta de espaço · 27/12/2026

FT-2026122701 e FT-2026122702. Somente dev. Escopo da entrega conforme adendo 03. A versão anterior 2cddceb não media o disco. A inspeção de todo o volume usada no diagnóstico fica fora do produto. A coleta não chama modelos, APIs externas, scanners ou rotinas de limpeza.

## Evidências de execução

- Windows, Node 22.21.0, distribuição gerada. Em diretório de estado isolado, uma coleta detalhada com leitura das reservas reais e dos metadados do Trunk levou 1,06 s. Em 100 chamadas seguintes sem mudança de faixa, mediana de 1,51 ms, p95 de 1,79 ms, máximo de 2,38 ms e 188 ms de CPU acumulada do processo. O histórico de 448 bytes permaneceu idêntico. São medições locais, sem garantia de latência em outros ambientes.
- A API autenticada em uso retornou alerta de pouco espaço, reserva do sistema, retenção e três temporários antigos. A primeira leitura não inventou variação. O instalador confirmou 2f82d5c e a comparação SHA-256 da fonte e dos arquivos instalados de disco, servidor, watchdog e monitor passou. Não houve limpeza de arquivos do usuário.
- As duas cópias instaladas da definição do plugin v1.11.0 identificam fs-vuln. A sobreposição YAML limita a concorrência a uma execução e mantém o comando de segurança. A validação não disparou atualização da base. A proteção se aplica por agendador desta fonte e não coordena projetos externos.

## Verificação reproduzível

1. Conferir os 67 artefatos com `node scripts/sync-src.mjs --check`. O ciclo de geração usa `--write`. Conferir `git diff --check` em relação a 2cddceb e o mapa das quatro sentenças vinculadas à revisão material. O validador global já falhava por ausência de mapeamento na linha 7 do RCF anterior. Sem migração do legado nesta entrega.
2. Com temporários isolados sob constructor e TEST_REPO_PATH apontando para o nome fictício jeancarloem.com.blog nesse diretório, executar `node --test constructor/test-disk-health.mjs constructor/test-monitor-recovery.mjs constructor/test-multichat-delivery.mjs localworker/test-monitor-view.mjs localworker/test-history.mjs localworker/test-context-manager.mjs localworker/test-job-control.mjs`. Treze testes aprovados. O Windows exige permissão para a junção de ensaio e o loopback local. As cópias de teste da retenção e do controle agora incluem a memória operacional e materializam o pedido antes da falha. Nenhuma guarda de retenção foi alterada.
3. A página existente foi exercitada com dados simulados em DOM de teste, incluindo alerta crítico, valores ausentes e inspeção parcial. A leitura da API foi real. A passagem de data e a concorrência foram simuladas. Não houve ensaio visual em dispositivos físicos nem teste de esgotamento real.
