# Materializa uma unica distribuicao oficial por revisao e perfil Codex.
param([Parameter(Mandatory)][string]$CodexHome, [string]$ResourceSource, [switch]$VerifyOnly)
$ErrorActionPreference = 'Stop'
$lock = Get-Content -Raw -LiteralPath (Join-Path $PSScriptRoot 'governance.lock.json') | ConvertFrom-Json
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
try {
  foreach ($entry in $lock.files.PSObject.Properties) {
    $target = Join-Path $stage $entry.Name
    if ($ResourceSource) { $source = Join-Path $ResourceSource $entry.Name }
    else {
      $uri = "https://raw.githubusercontent.com/jcempro/agents.md/$($lock.revision)/dist/.ia.rules/resources/execution-role/$($entry.Name)"
      Invoke-WebRequest -UseBasicParsing -TimeoutSec 30 -Uri $uri -OutFile $target
      $source = $target
    }
    $value = Read-VerifiedResource $source $entry.Value
    [IO.File]::WriteAllText($target,$value,$utf8)
  }
  try { [IO.Directory]::Move($stage,$destination) }
  catch { if (-not [IO.Directory]::Exists($destination)) { throw }; Confirm-Distribution }
} finally {
  if ([IO.Directory]::Exists($stage)) {
    foreach ($entry in $lock.files.PSObject.Properties) { [IO.File]::Delete((Join-Path $stage $entry.Name)) }
    [IO.Directory]::Delete($stage)
  }
}
return $destination
