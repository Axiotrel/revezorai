# Manutenção da fonte do localWorker

Este checkout adota **SW-HYBRID** para a manutenção do próprio localWorker. O provedor exige também adoção na instalação e contrato `maintenance_supervision` v1 válido. A seleção do regime segue o módulo oficial do Supervisor. A API, os limites verificados pelo provedor e os critérios de aceite desta integração constam do [RCF](RCF.md).

Preserve `.localworker-maintenance-id` ao mover a fonte. O marcador e esta extensão pertencem ao checkout e devem ficar fora de `src/`. Parâmetros de distribuição e instruções em `howto.md` devem funcionar sem caminhos, identificadores ou preferências privados da máquina construtora.

Após alterar um artefato instalável, execute `node scripts/sync-src.mjs --write`, confira a paridade com `node scripts/sync-src.mjs --check` e valide a unidade funcional. Configure os hooks versionados por `git config core.hooksPath .githooks`. Na fonte vinculada à instalação de uso, toda atualização funcional validada exige instalação imediata pelo instalador oficial, conferência dos hashes e registro da revisão efetiva. Cada unidade funcional validada exige commit exclusivo dos caminhos pertinentes e tentativa imediata de push pelo Supervisor ao remoto configurado da integração. Registre eventual impedimento de publicação.
