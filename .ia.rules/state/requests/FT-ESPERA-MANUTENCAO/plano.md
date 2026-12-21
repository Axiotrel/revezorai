# FT-ESPERA-MANUTENCAO

1. Separar no RCF a espera do construtor da execução distribuída. Preservar SW-HYBRID, revisão, identidade do cliente, origem e pausas existentes.
2. Usar o agendador local com estado privado, cópia da revisão Git e instalador oficial. Desacoplar instalação dos hooks síncronos. Registrar espera pontual por instalação, disponibilidade, job ou turno externo e eventual retomada causal sem duplicar callbacks.
3. Exercitar trocas de revisão, isolamento, falhas, interrupção e bloqueios. Conferir o serviço em uso, o recibo, os hashes e a limpeza da árvore. A autorização para retomar SiteMath, Blog e FormulaKit é explícita e posterior à instalação.
