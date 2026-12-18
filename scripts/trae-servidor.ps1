# Mantiene el servidor de TRÁE encendido: si se cae, lo vuelve a arrancar a los 5 segundos.
# Lo lanza la tarea programada de Windows (ver instalar-arranque.ps1).
$ErrorActionPreference = 'Continue'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz
$registros = Join-Path $raiz 'server\datos\registros'
New-Item -ItemType Directory -Force $registros | Out-Null
$bitacora = Join-Path $registros 'arranques.log'

while ($true) {
  Add-Content -Encoding utf8 $bitacora "$(Get-Date -Format s) Arrancando servidor"
  & node --no-warnings --env-file-if-exists=server/datos/trae.env server/index.js *>> (Join-Path $registros 'servidor.log')
  Add-Content -Encoding utf8 $bitacora "$(Get-Date -Format s) El servidor se detuvo (código $LASTEXITCODE). Reinicio en 5 s"
  Start-Sleep -Seconds 5
}
