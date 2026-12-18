# Registra (o quita) la tarea de Windows que arranca TRÁE al iniciar sesión.
#   npm run arranque:instalar
#   npm run arranque:quitar
param([switch]$Quitar)
$nombre = 'TRAE servidor'

if ($Quitar) {
  Unregister-ScheduledTask -TaskName $nombre -Confirm:$false -ErrorAction SilentlyContinue
  Get-CimInstance Win32_Process -Filter "Name = 'powershell.exe'" |
    Where-Object { $_.CommandLine -like '*trae-servidor.ps1*' } |
    ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  Write-Host 'Arranque automático quitado.'
  exit 0
}

$script = Join-Path $PSScriptRoot 'trae-servidor.ps1'
$accion = New-ScheduledTaskAction -Execute 'powershell.exe' `
  -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`""
$disparador = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
$ajustes = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries `
  -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 1)
Register-ScheduledTask -TaskName $nombre -Action $accion -Trigger $disparador -Settings $ajustes -Force | Out-Null
Start-ScheduledTask -TaskName $nombre
Write-Host "Listo: TRÁE arranca solo al iniciar sesión y ya quedó encendido en http://localhost:8787"
