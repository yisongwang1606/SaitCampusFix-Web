param([switch]$BuildOnly)
$ErrorActionPreference = 'Stop'
& (Join-Path $PSScriptRoot 'database\init-local.ps1')
$config = Get-Content -LiteralPath (Join-Path $PSScriptRoot 'database\.local\connection.json') -Raw | ConvertFrom-Json
$env:CAMPUSFIX_DB_URL = "jdbc:postgresql://$($config.host):$($config.port)/$($config.database)"
$env:CAMPUSFIX_DB_USER = $config.appUser
$env:CAMPUSFIX_DB_PASSWORD = $config.appPassword
$env:CAMPUSFIX_MIGRATION_USER = $config.migrationUser
$env:CAMPUSFIX_MIGRATION_PASSWORD = $config.migrationPassword
if (!$env:JAVA_HOME) { $env:JAVA_HOME = 'C:\Program Files\Eclipse Adoptium\jdk-21.0.10.7-hotspot' }
Push-Location (Join-Path $PSScriptRoot 'backend')
try {
  & '.\mvnw.cmd' -B package
  if ($LASTEXITCODE -ne 0) { throw 'Java build or tests failed.' }
  if (!$BuildOnly) { & (Join-Path $env:JAVA_HOME 'bin\java.exe') -jar 'target\campusfix-0.0.1-SNAPSHOT.jar'; if ($LASTEXITCODE -ne 0) { throw 'The backend stopped with an error.' } }
} finally {
  Pop-Location
  Remove-Item Env:CAMPUSFIX_DB_PASSWORD,Env:CAMPUSFIX_MIGRATION_PASSWORD -ErrorAction SilentlyContinue
}
