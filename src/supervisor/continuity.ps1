# Sem parametros, apenas observa. A navegacao exige a instancia e sessao autorizadas.
param(
  [ValidatePattern('^[a-fA-F0-9]{8}(-[a-fA-F0-9]{4}){3}-[a-fA-F0-9]{12}$')][string]$ActivateThread,
  [string]$ExpectedBoot, [string]$ExpectedInstance, [string]$ExpectedFamily
)
$ErrorActionPreference='Stop'
$bootU6C=(Get-CimInstance -ClassName Win32_OperatingSystem -Property LastBootUpTime).LastBootUpTime.ToUniversalTime().Ticks.ToString()
$desktopU6C=Get-Process -Name Codex,ChatGPT -ErrorAction SilentlyContinue | Where-Object {
  $_.Path -and $_.Path -like '*\WindowsApps\OpenAI.Codex_*' -and $_.MainWindowHandle -ne 0
} | Sort-Object StartTime | Select-Object -First 1
$instanceU6C=$null
if($desktopU6C){$instanceU6C=([string]$desktopU6C.Id+'-'+$desktopU6C.StartTime.ToUniversalTime().Ticks)}
if($ActivateThread){
  if(-not $instanceU6C -or $ExpectedBoot -ne $bootU6C -or $ExpectedInstance -ne $instanceU6C){throw 'CONTINUITY_PAUSED'}
  $exe=$desktopU6C.Path
  $package=@(Get-AppxPackage -Name OpenAI.Codex | Where-Object {
    $exe.StartsWith(($_.InstallLocation+'\'),[StringComparison]::OrdinalIgnoreCase) -and
    (-not $ExpectedFamily -or $_.PackageFamilyName -eq $ExpectedFamily)
  })
  if($package.Count -ne 1){throw 'DESKTOP_PROTOCOL_PACKAGE_UNAVAILABLE'}
  [xml]$manifest=Get-Content -LiteralPath (Join-Path $package[0].InstallLocation 'AppxManifest.xml') -Raw
  if(-not $manifest.SelectNodes("//*[local-name()='Protocol' and @Name='codex']").Count){throw 'DESKTOP_THREAD_PROTOCOL_UNAVAILABLE'}
  $desktopU6C.Refresh()
  if($desktopU6C.HasExited -or $desktopU6C.MainWindowHandle -eq 0){throw 'DESKTOP_CLOSED_OR_UNAVAILABLE'}
  Start-Process -FilePath ('codex://threads/'+$ActivateThread) -WindowStyle Hidden
  return
}
@{schema=1;bootId=$bootU6C;desktopInstance=$instanceU6C}|ConvertTo-Json -Compress
