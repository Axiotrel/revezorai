# Manutenção da fonte do localWorker

Este checkout adota **SW-HYBRID** para a manutenção do próprio localWorker. O provedor exige também adoção na instalação e contrato `maintenance_supervision` v1 válido. A seleção do regime segue o módulo oficial do Supervisor. A API, os limites verificados pelo provedor e os critérios de aceite desta integração constam do [RCF](RCF.md).

Preserve `.localworker-maintenance-id` ao mover a fonte. O marcador e esta extensão pertencem ao checkout e devem ficar fora de `src/`. Parâmetros de distribuição e instruções em `howto.md` devem funcionar sem caminhos, identificadores ou preferências privados da máquina construtora.

Após alterar um artefato instalável, execute `node scripts/sync-src.mjs --write`, confira a paridade com `node scripts/sync-src.mjs --check` e valide a unidade funcional. Configure os hooks versionados por `git config core.hooksPath .githooks`. Na fonte vinculada à instalação de uso, toda atualização funcional validada exige instalação imediata pelo instalador oficial, conferência dos hashes e registro da revisão efetiva. Cada unidade funcional validada exige commit exclusivo dos caminhos pertinentes e tentativa imediata de push pelo Supervisor ao remoto configurado da integração. Registre eventual impedimento de publicação.

## Espera de manutenção

Na fonte vinculada, o hook publica e solicita a instalação ao agendador local. `MAINTENANCE_PENDING` não comprova instalação. Use `node scripts/maintenance.mjs status` pontualmente para conferir o recibo. Se houver trabalho independente, prossiga normalmente. Quando só restar esperar, registre uma condição verificável, confira o identificador e encerre o turno com pendência explícita. Não mantenha IA paga, chat ou terminal acompanhando relógio, logs ou fila.

- `node scripts/maintenance.mjs wait install` aguarda a instalação publicada. `wait idle` aguarda liberação do executor.
- `wait chat <UUID>` aguarda o término do turno em curso em outro chat. `wait job <UUID>` aguarda uma dependência de outro chat. Para job próprio preserve o callback normal, sem espera duplicada.
- Se o produto estiver inoperante e a espera for inviável, priorize o reparo autorizado nesta fonte. Use `wait ready` para adiar pontualmente a retomada até a recuperação do serviço. A indisponibilidade não amplia escopo. Ao retomar, volte à espera normal do produto. A interrupção explícita, troca de turno, de sessão ou de instância exige reavaliar o pedido.
- O agendador usa a revisão publicada sob o diretório privado do Git. Nova edição do checkout não muda o pacote já solicitado. Um envio ambíguo permanece registrado sem repetição. O mecanismo é exclusivo da manutenção e não cria solicitações ou revisões no Worker.

Antes de suspender o turno por uma espera prolongada real, consulte `UIUX-PAINEL-ESPERA` no `TODO.ia.md` da raiz. Em qualquer chat desta fonte, inclusive após compactação, retome automaticamente a frente pendente se estiver livre e for independente da operação em curso. Siga o estado salvo e o fluxo de autorização da fila. Não duplique a execução nem substitua a retomada principal.
