# Fixture de instalação isolada/adoção/idempotência; sem tarefa agendada ou jobs.
param([string]$NodeExe)
$ErrorActionPreference='Stop'
$WORKSPACE_S4W = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$PRIVATE_S4W = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot 'audit-private'))
$FIXTURE_S4W = Join-Path $PRIVATE_S4W ('hybrid-install-'+[guid]::NewGuid().ToString('D'))
$SCRIPT_S4W = Join-Path $WORKSPACE_S4W 'src/install.ps1'
New-Item -ItemType Directory -Path $FIXTURE_S4W | Out-Null
$WORKER_S4W = Join-Path $FIXTURE_S4W 'worker'
$CODEX_S4W = Join-Path $FIXTURE_S4W 'codex'
try {
  & $SCRIPT_S4W -WorkerHome $WORKER_S4W -CodexHome $CODEX_S4W -SkipPrerequisites -SkipModel -SkipWatchdog -EnableHybridMaintenance
  if ($LASTEXITCODE -ne 0) { throw 'Instalação falhou.' }
  $firstS4W=Get-Content -LiteralPath (Join-Path $WORKER_S4W 'config.json') -Raw | ConvertFrom-Json
  if ($firstS4W.maintenance_hybrid_version -ne 1 -or -not $firstS4W.maintenance_id) { throw 'Adoção/identidade ausentes.' }
  if (-not $firstS4W.governance_dir.StartsWith($CODEX_S4W + [IO.Path]::DirectorySeparatorChar)) { throw 'Governanca fora do perfil isolado.' }
  if (-not (Test-Path -LiteralPath (Join-Path $firstS4W.governance_dir 'route.js') -PathType Leaf)) { throw 'Seletor ausente.' }
  foreach($nameS4W in @('governance.lock.json','governance.mjs','delegation-policy.mts','delegation-policy.mjs','server.mjs','worker-core.mjs','worker-runner.mjs')) {
    if ((Get-FileHash -LiteralPath (Join-Path $WORKER_S4W $nameS4W)).Hash -ne (Get-FileHash -LiteralPath (Join-Path $WORKSPACE_S4W ('src/localworker/'+$nameS4W))).Hash) { throw "Artefato divergente: $nameS4W" }
  }
  # Atualização SEM repetir opt-in deve preservar a adoção e escolhas anteriores.
  $package = Join-Path $FIXTURE_S4W 'pacote avulso'
  Copy-Item -LiteralPath (Join-Path $WORKSPACE_S4W 'src') -Destination $package -Recurse
  & (Join-Path $package 'install.ps1') -WorkerHome $WORKER_S4W -CodexHome $CODEX_S4W -SkipPrerequisites -SkipModel -SkipWatchdog
  if ((Test-Path -LiteralPath (Join-Path $package '.localworker-maintenance-id')) -or
      (Test-Path -LiteralPath (Join-Path $FIXTURE_S4W '.localworker-maintenance-id'))) { throw 'Atualizacao avulsa registrou uma nova origem.' }
  if ($LASTEXITCODE -ne 0) { throw 'Reinstalação falhou.' }
  $secondS4W=Get-Content -LiteralPath (Join-Path $WORKER_S4W 'config.json') -Raw | ConvertFrom-Json
  foreach($keyS4W in @('governance_dir','maintenance_hybrid_version','maintenance_repo','maintenance_id','model','context_tokens','timeout_ms')) {
    if($firstS4W.$keyS4W -ne $secondS4W.$keyS4W) { throw "Configuração não preservada: $keyS4W" }
  }
  # Uma instalação legada pode ter apenas a raiz. Recupere seu marcador existente.
  $secondS4W.PSObject.Properties.Remove('maintenance_id')
  $configPath = Join-Path $WORKER_S4W 'config.json'
  [IO.File]::WriteAllText($configPath, ($secondS4W | ConvertTo-Json -Depth 10))
  & (Join-Path $package 'install.ps1') -WorkerHome $WORKER_S4W -CodexHome $CODEX_S4W -SkipPrerequisites -SkipModel -SkipWatchdog
  $legacy = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
  if ($LASTEXITCODE -ne 0 -or $legacy.maintenance_id -ne $firstS4W.maintenance_id -or $legacy.maintenance_repo -ne $firstS4W.maintenance_repo) {
    throw 'Origem legada perdida na atualizacao avulsa.'
  }
  Write-Output 'hybrid installer: instalação nova, arquivos equivalentes, adoção/identidade, atualização idempotente e escolhas preservadas OK'
} finally {
  $resolvedS4W=[IO.Path]::GetFullPath($FIXTURE_S4W)
  if ([IO.Path]::GetDirectoryName($resolvedS4W) -ne $PRIVATE_S4W) { throw 'Limpeza fora do alvo recusada.' }
  $itemS4W=Get-Item -LiteralPath $resolvedS4W -Force -ErrorAction SilentlyContinue
  if($itemS4W -and $itemS4W.PSIsContainer -and -not ($itemS4W.Attributes -band [IO.FileAttributes]::ReparsePoint)) { Remove-Item -LiteralPath $resolvedS4W -Recurse -Force }
}
