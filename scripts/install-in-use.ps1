# Publica apenas no Worker ja vinculado a esta fonte. O Git guarda o ultimo aceite local.
param([Parameter(Mandatory)][string]$WorkerHome,[string]$Revision)
$ErrorActionPreference = 'Stop'
$root = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
$payload = $root
if ($Revision) {
  if ($Revision -cnotmatch '^[0-9a-f]{40}$' -or (Split-Path -Leaf $payload) -cne $Revision) {throw 'Revisao invalida.'}
  $root = (Resolve-Path -LiteralPath (Join-Path $payload '../../..')).Path
  if ($payload -ine (Join-Path $root ".git/revezor-maintenance/$Revision").Replace('/','\')) {throw 'Snapshot fora da origem.'}
}
Set-Location -LiteralPath $root
if ($env:LOCAL_WORKER_JOB_ID) { throw 'Instalacao pendente de retomada pelo Supervisor. Um job nao pode aguardar a propria conclusao.' }
$WorkerHome = (Resolve-Path -LiteralPath $WorkerHome).Path
$mutex = [Threading.Mutex]::new($false, 'Local\LocalWorkerInstallInUse')
$owns = $false
try {
  try { $owns = $mutex.WaitOne(60000) } catch [Threading.AbandonedMutexException] { $owns = $true }
  if (-not $owns) { throw 'Outra instalacao esta em andamento. Retome pelo instalador oficial.' }
  $config = Get-Content -LiteralPath (Join-Path $WorkerHome 'config.json') -Raw | ConvertFrom-Json
  $id = [IO.File]::ReadAllText((Join-Path $root '.localworker-maintenance-id')).Trim()
  if ($config.maintenance_id -ne $id -or (Resolve-Path -LiteralPath $config.maintenance_repo).Path -ine $root) {
    throw 'O Worker de uso pertence a outra fonte.'
  }
  $head = git rev-parse --verify HEAD
  if ($LASTEXITCODE) { throw 'HEAD indisponivel.' }
  $paths = @('src', ':(exclude)src/README.md', ':(exclude)src/supervisor/README.md')
  if ($Revision) {
    git diff --quiet $Revision $head -- @paths
    if ($LASTEXITCODE) {throw 'Distribuicao substituida antes da instalacao.'}
    $head = $Revision
  }
  $previous = git config --local --get localworker.installedCommit
  if ($LASTEXITCODE -notin @(0,1)) { throw 'Falha ao consultar o recibo local.' }
  if ($LASTEXITCODE -eq 0) {
    if ($previous -notmatch '^[0-9a-f]{40}$') { throw 'Recibo Git de instalacao invalido.' }
    git diff --quiet $previous $head -- @paths
    if ($LASTEXITCODE -eq 0) { return }
    if ($LASTEXITCODE -ne 1) { throw 'Falha ao comparar a versao instalada.' }
  }
  if (-not $Revision) {
    git diff --quiet HEAD -- @paths
    if ($LASTEXITCODE) { throw 'Existem alteracoes de distribuicao fora do commit.' }
  }
  $codexHome = Split-Path -Parent $config.codex_config
  $installer = Join-Path $payload 'src/install.ps1'
  $systemShell = Join-Path $env:SystemRoot 'System32/WindowsPowerShell/v1.0/powershell.exe'
  $env:LOCAL_MODEL = $null
  $options = @('-WorkerHome',$WorkerHome,'-CodexHome',$codexHome,'-SkipPrerequisites','-SkipModel','-SkipWatchdog','-WaitForIdle')
  $rules = Join-Path $codexHome 'AGENTS.override.md'
  if (-not (Test-Path -LiteralPath $rules)) { $rules = Join-Path $codexHome 'AGENTS.md' }
  if (-not (Test-Path -LiteralPath $rules) -or -not ([IO.File]::ReadAllText($rules).Contains('<!-- LOCALWORKER_GLOBAL_START -->'))) { $options += '-SkipGlobalRules' }
  & $systemShell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File $installer @options
  if ($LASTEXITCODE) { throw 'Instalacao do Worker falhou.' }

  . (Join-Path $payload 'constructor/supervisor-installation-tasks.ps1')
  $tasks = Select-SupervisorInstallationTasksC9R -Tasks @(Get-ScheduledTask | Where-Object TaskName -Like 'CodexSupervisorResume-*')
  foreach ($task in $tasks) {
    if ($task.Actions.Count -ne 1 -or $task.Actions[0].Arguments -notmatch '^//B //Nologo "(.+\\launch\.vbs)"$') { throw 'Destino de continuidade ambiguo.' }
    $target = Split-Path -Parent $Matches[1]
    $binding = Get-Content -LiteralPath (Join-Path $target 'config.json') -Raw | ConvertFrom-Json
    if ($binding.workerHome -ine $WorkerHome) { continue }
    if ($task.TaskName -ne ('CodexSupervisorResume-'+$binding.threadId)) { throw 'Vinculo de continuidade divergente.' }
    & $systemShell -NoProfile -NonInteractive -ExecutionPolicy Bypass -File (Join-Path $payload 'src/supervisor/install.ps1') -UpdatePayloadOnly -ThreadId $binding.threadId -RepoPath $binding.repoPath -Target $target -WorkerHome $WorkerHome -CodexHome $binding.codexHome -WaitForIdle
    if ($LASTEXITCODE) { throw 'Instalacao do componente de continuidade falhou.' }
  }
  $current = git rev-parse HEAD
  if ($LASTEXITCODE) {throw 'HEAD indisponivel apos instalar.'}
  git diff --quiet $head $current -- @paths
  if ($LASTEXITCODE) { throw 'Distribuicao substituida durante a instalacao.' }
  if (-not $Revision) {
    git diff --quiet HEAD -- @paths
    if ($LASTEXITCODE) {throw 'Fonte alterada durante a instalacao.'}
  }
  $list=(Select-String -LiteralPath (Join-Path $payload 'src/localworker/install.ps1') -Pattern '^\$files =').Line
  if (!$list) {throw 'Inventario do instalador ausente.'}
  foreach ($entry in [regex]::Matches($list,"'([^']+)'")) {
    $name=$entry.Groups[1].Value
    if ($name -eq 'config.json') {continue}
    $expected=(Get-FileHash -LiteralPath (Join-Path $payload "src/localworker/$name")).Hash
    if ($expected -ne (Get-FileHash -LiteralPath (Join-Path $WorkerHome $name)).Hash) {throw "Hash instalado divergente $name"}
  }
  git config --local localworker.installedCommit $head
  if ($LASTEXITCODE) { throw 'Falha ao registrar a versao instalada.' }
  Write-Output "INSTALLED_COMMIT $head"
} finally {
  if ($owns) { $mutex.ReleaseMutex() }
  $mutex.Dispose()
}
