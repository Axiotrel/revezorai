param([Parameter(Mandatory)][string]$Root, [Parameter(Mandatory)][DateTime]$Deadline)
$ErrorActionPreference = 'Stop'
function Read-InstallationSnapshot {
  param([string]$FilePath)
  $delay = 25
  while ($true) {
    try {
      # A troca por rename deve poder terminar mesmo durante a leitura.
      $stream = [IO.File]::Open($FilePath, [IO.FileMode]::Open, [IO.FileAccess]::Read,
        [IO.FileShare]::ReadWrite -bor [IO.FileShare]::Delete)
      try {
        $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::UTF8, $true)
        try { return ($reader.ReadToEnd() | ConvertFrom-Json) }
        finally { $reader.Dispose() }
      } finally { $stream.Dispose() }
    } catch {
      $reason = $_.Exception.GetBaseException()
      if ($reason -is [IO.FileNotFoundException]) { throw $reason }
      if ($reason -isnot [IO.IOException] -or ($reason.HResult -band 0xffff) -notin @(32,33)) { throw }
      if ([DateTime]::UtcNow.AddMilliseconds($delay) -ge $Deadline) { throw 'Tempo de espera da instalação esgotado. Jobs preservados.' }
      Start-Sleep -Milliseconds $delay
      $delay = [Math]::Min(1000, $delay * 2)
    }
  }
}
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
    try { $activeA3C = Read-InstallationSnapshot $activeFileA3C }
    catch [IO.FileNotFoundException] { return }
    if ($activeA3C.PSObject.Properties['job_id'] -and $null -eq $activeA3C.job_id) { return }
    if ($activeA3C.job_id -notmatch '^[0-9a-fA-F]{8}(-[0-9a-fA-F]{4}){3}-[0-9a-fA-F]{12}$') { throw 'ID ativo inválido; atualização recusada.' }
    $stateFileA3C = Join-Path (Join-Path $Root 'jobs') (Join-Path $activeA3C.job_id 'state.json')
    $stateA3C = Read-InstallationSnapshot $stateFileA3C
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
