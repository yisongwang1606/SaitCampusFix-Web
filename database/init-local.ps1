param([int]$Port = 55432)
$ErrorActionPreference = 'Stop'
$pgBin = 'C:\Program Files\PostgreSQL\18\bin'
if (!(Test-Path -LiteralPath (Join-Path $pgBin 'initdb.exe'))) { throw 'PostgreSQL 18 tools were not found. Set pgBin in this script to your PostgreSQL bin directory.' }
$localDir = Join-Path $PSScriptRoot '.local'
$dataDir = Join-Path $localDir 'data'
$configPath = Join-Path $localDir 'connection.json'
New-Item -ItemType Directory -Path $localDir -Force | Out-Null
$sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
$acl = Get-Acl -LiteralPath $localDir
if (!$acl.AreAccessRulesProtected) {
  $acl.SetAccessRuleProtection($true, $false)
  $acl.AddAccessRule([System.Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
  Set-Acl -LiteralPath $localDir -AclObject $acl
}
function New-Secret { $bytes = [byte[]]::new(32); [Security.Cryptography.RandomNumberGenerator]::Fill($bytes); return [Convert]::ToHexString($bytes).ToLowerInvariant() }
if (!(Test-Path -LiteralPath $configPath)) {
  $config = [ordered]@{ host='127.0.0.1'; port=$Port; database='campusfix_group8'; adminUser='postgres'; adminPassword=(New-Secret); migrationUser='campusfix_owner'; migrationPassword=(New-Secret); appUser='campusfix_app'; appPassword=(New-Secret) }
  $config | ConvertTo-Json | Set-Content -LiteralPath $configPath -Encoding utf8
}
$config = Get-Content -LiteralPath $configPath -Raw | ConvertFrom-Json
if (!(Test-Path -LiteralPath (Join-Path $dataDir 'PG_VERSION'))) {
  $pwFile = Join-Path $localDir 'init-password.txt'
  try {
    $config.adminPassword | Set-Content -LiteralPath $pwFile -Encoding ascii
    & (Join-Path $pgBin 'initdb.exe') -D $dataDir -U postgres --encoding=UTF8 --locale=C --auth=scram-sha-256 --pwfile=$pwFile | Out-Null
    if ($LASTEXITCODE -ne 0) { throw 'PostgreSQL initialization failed.' }
  } finally { if (Test-Path -LiteralPath $pwFile) { Remove-Item -LiteralPath $pwFile } }
}
& (Join-Path $pgBin 'pg_ctl.exe') -D $dataDir status *> $null
if ($LASTEXITCODE -ne 0) {
  if (Get-NetTCPConnection -State Listen -LocalPort $config.port -ErrorAction SilentlyContinue) { throw "Port $($config.port) is already in use. The existing service was not changed." }
  # Use redirected files so the daemon cannot keep a PowerShell output pipe open.
  $startArgs = @('-D', ('"'+$dataDir+'"'), '-l', ('"'+(Join-Path $localDir 'postgres.log')+'"'), '-o', ('"-p '+$config.port+' -h 127.0.0.1"'), '-w', 'start')
  $started = Start-Process -FilePath (Join-Path $pgBin 'pg_ctl.exe') -ArgumentList $startArgs -WindowStyle Hidden -PassThru -RedirectStandardOutput (Join-Path $localDir 'pgctl-start.out.log') -RedirectStandardError (Join-Path $localDir 'pgctl-start.err.log')
  # Start-Process -Wait waits for the daemon's entire descendant tree on Windows.
  if (!$started.WaitForExit(30000)) { throw 'PostgreSQL startup timed out.' }
  if ($started.ExitCode -ne 0) { throw 'The project PostgreSQL instance could not start. Check database/.local/postgres.log.' }
}
$bootstrap = Join-Path $localDir 'bootstrap.sql'
$ownerPw = $config.migrationPassword
$appPw = $config.appPassword
$sql = @"
DO `$`$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='campusfix_owner') THEN
    CREATE ROLE campusfix_owner LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '$ownerPw';
  END IF;
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname='campusfix_app') THEN
    CREATE ROLE campusfix_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE PASSWORD '$appPw';
  END IF;
END `$`$;
SELECT 'CREATE DATABASE campusfix_group8 OWNER campusfix_owner' WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname='campusfix_group8') \gexec
REVOKE ALL ON DATABASE campusfix_group8 FROM PUBLIC;
GRANT CONNECT ON DATABASE campusfix_group8 TO campusfix_owner, campusfix_app;
\connect campusfix_group8
ALTER SCHEMA public OWNER TO campusfix_owner;
REVOKE ALL ON SCHEMA public FROM PUBLIC;
GRANT USAGE ON SCHEMA public TO campusfix_app;
ALTER ROLE campusfix_app IN DATABASE campusfix_group8 SET statement_timeout = '5s';
"@
$oldPassword = $env:PGPASSWORD
try {
  $sql | Set-Content -LiteralPath $bootstrap -Encoding utf8
  $env:PGPASSWORD = $config.adminPassword
  & (Join-Path $pgBin 'psql.exe') -X -w -h $config.host -p $config.port -U postgres -d postgres -v ON_ERROR_STOP=1 -f $bootstrap | Out-Null
  if ($LASTEXITCODE -ne 0) { throw 'Project database bootstrap failed.' }
} finally { $env:PGPASSWORD = $oldPassword; if (Test-Path -LiteralPath $bootstrap) { Remove-Item -LiteralPath $bootstrap } }
Write-Host "PostgreSQL ready: $($config.host):$($config.port) / $($config.database). Credentials are private in database/.local/connection.json."
