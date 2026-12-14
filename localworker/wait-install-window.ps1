param([Parameter(Mandatory)][string]$Root, [Parameter(Mandatory)][DateTime]$Deadline)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $Root -PathType Container)) { return }
$watcherA3C = [IO.FileSystemWatcher]::new($Root, 'state.json')
$watcherA3C.IncludeSubdirectories = $true
$watcherA3C.EnableRaisingEvents = $true
$reportedA3C = $null
try {
  while ($true) {
    $remainingMs = [int][Math]::Min(60000, ($Deadline - [DateTime]::UtcNow).TotalMilliseconds)
    if ($remainingMs -le 0) { throw 'Tempo de espera da instalação esgotado. Jobs preservados.' }
    $activeFileA3C = Join-Path $Root 'active.json'
    if (-not (Test-Path -LiteralPath $activeFileA3C)) { return }
    try { $activeA3C = [IO.File]::ReadAllText($activeFileA3C) | ConvertFrom-Json }
    catch [IO.FileNotFoundException] { return }
    if ($activeA3C.PSObject.Properties['job_id'] -and $null -eq $activeA3C.job_id) { return }
    if ($activeA3C.job_id -notmatch '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$') { throw 'ID ativo inválido; atualização recusada.' }
    $stateFileA3C = Join-Path (Join-Path $Root 'jobs') (Join-Path $activeA3C.job_id 'state.json')
    $stateA3C = [IO.File]::ReadAllText($stateFileA3C) | ConvertFrom-Json
    if ($stateA3C.job_id -ne $activeA3C.job_id) { throw 'Identidade do estado ativo divergente.' }
    if ($stateA3C.status -in @('COMPLETED','FAILED','CANCELLED')) { return }
    if ($reportedA3C -ne $activeA3C.job_id) {
      Write-Output "Instalação aguardando término do job $($activeA3C.job_id) por evento local."
      $reportedA3C = $activeA3C.job_id
    }
    # Evento é preferencial; timeout apenas recupera evento perdido, sem inferência ou rede.
    $null = $watcherA3C.WaitForChanged([IO.WatcherChangeTypes]::All, $remainingMs)
  }
} finally { $watcherA3C.Dispose() }
