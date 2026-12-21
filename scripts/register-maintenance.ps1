param([Parameter(Mandatory)][string]$NodeExe)
$ErrorActionPreference='Stop'
$package=Split-Path -Parent $PSScriptRoot
$base=Split-Path -Parent $package
if ((Split-Path -Leaf $base) -ne 'revezor-maintenance' -or (Split-Path -Leaf $package) -notmatch '^[a-f0-9]{40}$') {throw 'Pacote de manutencao invalido.'}
$script=Join-Path $PSScriptRoot 'maintenance.mjs'
$launcher=Join-Path $base 'launch.vbs'
$pending=Join-Path $base 'pending'
$exe=Join-Path $env:SystemRoot 'System32\wscript.exe'
$identity=[Security.Principal.WindowsIdentity]::GetCurrent().Name
$sha=[Security.Cryptography.SHA256]::Create()
try {$suffix=[BitConverter]::ToString($sha.ComputeHash([Text.Encoding]::UTF8.GetBytes($base))).Replace('-','').Substring(0,16)} finally {$sha.Dispose()}
$name="RevezorAI-Maintenance-$suffix"
$arguments='//B //Nologo "'+$launcher+'"'
$old=Get-ScheduledTask -TaskName $name -ErrorAction SilentlyContinue
if($old -and ($old.Actions.Count -ne 1 -or $old.Actions[0].Execute -ine $exe -or $old.Actions[0].Arguments -ne $arguments)){
  throw 'Tarefa alheia preservada.'
}
$code=@"
Set fso=CreateObject("Scripting.FileSystemObject")
If Not fso.FolderExists("$pending") Then WScript.Quit 0
If fso.GetFolder("$pending").Files.Count=0 Then WScript.Quit 0
Set sh=CreateObject("WScript.Shell")
WScript.Quit sh.Run(Chr(34) & "$NodeExe" & Chr(34) & " " & Chr(34) & "$script" & Chr(34) & " tick",0,True)
"@
$tmp="$launcher.$PID.tmp"
[IO.File]::WriteAllText($tmp,$code,[Text.Encoding]::Unicode)
if(Test-Path -LiteralPath $launcher){[IO.File]::Replace($tmp,$launcher,"$launcher.previous")}else{[IO.File]::Move($tmp,$launcher)}
if(!$old){
  $action=New-ScheduledTaskAction -Execute $exe -Argument $arguments
  $period=New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 1) -RepetitionDuration (New-TimeSpan -Days 3650)
  $user=New-ScheduledTaskPrincipal -UserId $identity -LogonType Interactive -RunLevel Limited
  $settings=New-ScheduledTaskSettingsSet -MultipleInstances IgnoreNew -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 70)
  Register-ScheduledTask -TaskName $name -Action $action -Trigger $period -Principal $user -Settings $settings -Description 'Instalacao publicada e espera de manutencao, sem inferencia.' | Out-Null
}
Start-ScheduledTask -TaskName $name
