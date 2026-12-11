$ErrorActionPreference = 'Stop'
$dataDir = Join-Path $PSScriptRoot '.local\data'
if (!(Test-Path -LiteralPath (Join-Path $dataDir 'PG_VERSION'))) { Write-Host 'Project database is not initialized.'; exit 0 }
& 'C:\Program Files\PostgreSQL\18\bin\pg_ctl.exe' -D $dataDir -m fast -w stop
if ($LASTEXITCODE -ne 0) { throw 'Project database could not stop, or is already stopped.' }
