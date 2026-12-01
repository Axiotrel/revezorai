# Medição local do consumo do supervisor

`supervisor-usage.mts` lê uma linha da tabela `threads` do Codex Desktop por chave primária, em SQLite somente leitura. Cada fotografia abre e fecha a conexão. Funciona com Node.js 22.21, sem inferência, rede, consulta às mensagens ou processo residente. Os caminhos dos arquivos de saída ficam a cargo de quem mede. Guarde as fotografias em área privada, pois identificam o chat e a instalação.

## Medir uma demanda

Prepare um arquivo curto e imutável com a entrada, a revisão inicial do projeto e os testes de aceite. Use uma sessão dedicada à demanda durante cada intervalo. Comece antes do planejamento e termine depois do último retrabalho e da revisão. Em PowerShell, com diretório privado de saída já existente:

```powershell
$medidor = 'constructor/supervisor-usage.mts'
$banco = Join-Path $env:USERPROFILE '.codex/state_5.sqlite'
$demanda = 'pedido-e-aceite.md'
$raiz = (Get-Location).Path
# Definir $chatDireto e $chatAssistido com as identidades verificadas das sessões.
# Antes e depois da execução direta, respectivamente:
node $medidor snapshot $banco $chatDireto $raiz $demanda direct > direto-inicio.json
node $medidor snapshot $banco $chatDireto $raiz $demanda direct > direto-fim.json
# Antes e depois da execução assistida, respectivamente:
node $medidor snapshot $banco $chatAssistido $raiz $demanda assisted > assistido-inicio.json
node $medidor snapshot $banco $chatAssistido $raiz $demanda assisted > assistido-fim.json
node $medidor compare direto-inicio.json direto-fim.json assistido-inicio.json assistido-fim.json
```

Use PowerShell 7 e nomes de saída exclusivos para cada ensaio. Ajuste o caminho do banco quando a instalação usar outro diretório. É possível medir um único intervalo com `node constructor/supervisor-usage.mts delta inicio.json fim.json`. Os comandos fazem leituras pontuais; abrir uma sessão ou executar a demanda fica fora do medidor. Um chat que também processou outros pedidos produz um intervalo contaminado. Uma leitura antes de o cliente atualizar o contador pode subestimar o uso.

## Interpretar a comparação

O relatório informa tokens observados, duração de cada intervalo e diferença em tokens (assistido menos direto). A comparação exige a mesma raiz, o mesmo arquivo de demanda por SHA-256 e o mesmo modelo e provedor reportados. Cada intervalo exige identidade estável e contador não decrescente. Use a mesma configuração de esforço, condições de cache e carga comparáveis e o mesmo estado inicial. A equivalência dos resultados exige revisão independente, inclusive dos testes, da qualidade da entrega, das tentativas e da intervenção humana. Um resultado reprovado permanece registrado como tal.

`threads.tokens_used` é um contador agregado da sessão. Estes dados não discriminam entrada, saída, cache, franquia ou cobrança por demanda. O campo `paid_amount` fica nulo. Quando o provedor disponibilizar itens faturados atribuíveis aos dois intervalos, a diferença financeira será a diferença entre as somas desses itens na mesma moeda. Converter o total agregado por uma tarifa única de entrada ou saída produziria um valor sem sustentação.

O extrator histórico `audit-observed-usage.mts` mede os contadores **locais** de uma captura de jobs. Esses contadores e os do chat pertencem a componentes diferentes e devem ser apresentados separadamente.
