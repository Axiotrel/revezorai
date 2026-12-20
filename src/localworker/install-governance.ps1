# Materializa uma unica distribuicao oficial por revisao e perfil Codex.
param([string]$CodexHome, [string]$ResourceSource, [switch]$VerifyOnly, [switch]$CheckQueueContract)
$ErrorActionPreference = 'Stop'
$lock = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'governance.lock.json') | ConvertFrom-Json
# Contratos da fila e da memória conferidos no ZIP oficial da v0.1.22.
if ($lock.repository -ne 'Axiotrel/agents.md' -or $lock.release -ne 'v0.1.22' -or
    $lock.archive_sha256 -ne '8224026cd1082ca1e8ec3abcc34351c91c006f739a7d77a234eb35b52b8736b1' -or
    $lock.files.'shared.md' -ne '345364913549730c78ef0b3172b842c3b9f9f8c5865671922a4bf12eecd68736' -or
    $lock.files.'supervisor.md' -ne '4625868f333ab7e3e00c6a9a82246626b0caaf8af185d9adc98d63a5aff52225') {
  throw 'Instalacao da fila bloqueada: contrato de aceite, ordem e continuidade sem release normativo qualificado.'
}
if ($CheckQueueContract) { return }
if (-not $CodexHome) { throw 'CodexHome obrigatorio para materializar ou conferir os recursos.' }
$destination = Join-Path ([IO.Path]::GetFullPath($CodexHome)) ("governance/jcempro-agents/" + $lock.revision)
$utf8 = [Text.UTF8Encoding]::new($false, $true)
function Read-VerifiedResource([string]$file, [string]$expected) {
  $value = $utf8.GetString([IO.File]::ReadAllBytes($file)).Replace("`r`n", "`n")
  $sha = [Security.Cryptography.SHA256]::Create()
  try { $digest = [BitConverter]::ToString($sha.ComputeHash($utf8.GetBytes($value))).Replace('-','') }
  finally { $sha.Dispose() }
  if ($digest -ne $expected) { throw "Governanca incompativel: $file" }
  return $value
}
function Confirm-Distribution {
  foreach ($entry in $lock.files.PSObject.Properties) {
    $null = Read-VerifiedResource (Join-Path $destination $entry.Name) $entry.Value
  }
}
if (Test-Path -LiteralPath $destination) { Confirm-Distribution; return $destination }
if ($VerifyOnly) { throw "Distribuicao de governanca ausente: $destination" }
if (-not $ResourceSource) {
  foreach ($parent in '..','../..') {
    $candidate = Join-Path $PSScriptRoot "$parent/.ia.rules/resources/execution-role"
    if (Test-Path -LiteralPath $candidate -PathType Container) { $ResourceSource = $candidate; break }
  }
}
$stage = "$destination.$([guid]::NewGuid()).tmp"
$null = [IO.Directory]::CreateDirectory($stage)
$archivePath = "$stage.zip"
$archive = $null
try {
  if (-not $ResourceSource) {
    $uri = "https://github.com/$($lock.repository)/releases/download/$($lock.release)/agents-$($lock.release).zip"
    Invoke-WebRequest -UseBasicParsing -TimeoutSec 60 -Uri $uri -OutFile $archivePath
    if ((Get-FileHash -LiteralPath $archivePath -Algorithm SHA256).Hash -ine $lock.archive_sha256) { throw 'SHA-256 do release de governanca divergente.' }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    $archive = [IO.Compression.ZipFile]::OpenRead($archivePath)
  }
  foreach ($entry in $lock.files.PSObject.Properties) {
    $target = Join-Path $stage $entry.Name
    if ($ResourceSource) { $source = Join-Path $ResourceSource $entry.Name }
    else {
      $member = $archive.GetEntry(".ia.rules/resources/execution-role/$($entry.Name)")
      if (-not $member) { throw "Modulo ausente no release: $($entry.Name)" }
      [IO.Compression.ZipFileExtensions]::ExtractToFile($member,$target)
      $source = $target
    }
    $value = Read-VerifiedResource $source $entry.Value
    [IO.File]::WriteAllText($target,$value,$utf8)
  }
  try { [IO.Directory]::Move($stage,$destination) }
  catch { if (-not [IO.Directory]::Exists($destination)) { throw }; Confirm-Distribution }
} finally {
  if ($archive) { $archive.Dispose() }
  [IO.File]::Delete($archivePath)
  if ([IO.Directory]::Exists($stage)) {
    foreach ($entry in $lock.files.PSObject.Properties) { [IO.File]::Delete((Join-Path $stage $entry.Name)) }
    [IO.Directory]::Delete($stage)
  }
}
return $destination
