$ErrorActionPreference='Stop'
$bundledNode=Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\node\bin\node.exe'
$bundledPnpm=Join-Path $env:USERPROFILE '.cache\codex-runtimes\codex-primary-runtime\dependencies\bin\fallback\pnpm.cmd'
$nodeCommand=Get-Command node -ErrorAction SilentlyContinue
$nodeExe=if ($nodeCommand) { $nodeCommand.Source } else { $null }
$version=if ($nodeExe) { [version]((& $nodeExe --version).TrimStart('v')) } else { [version]'0.0' }
$supported=($version.Major -eq 20 -and $version -ge [version]'20.19') -or ($version -ge [version]'22.12')
if (!$supported) {
  if (!(Test-Path -LiteralPath $bundledNode)) { throw 'Use Node.js 22.12+ or 24. The installed Node.js is too old for Vite 8.' }
  $nodeExe=$bundledNode
}
$oldPath=$env:Path
$env:Path=(Split-Path -Parent $nodeExe)+';'+$env:Path
Push-Location (Join-Path $PSScriptRoot 'frontend')
try {
  if (!(Test-Path -LiteralPath 'node_modules\vite\bin\vite.js')) {
    if (Test-Path -LiteralPath $bundledPnpm) { & $bundledPnpm install }
    else { & npm install }
    if ($LASTEXITCODE -ne 0) { throw 'Frontend dependency installation failed.' }
  }
  & $nodeExe 'node_modules\vite\bin\vite.js' --host 127.0.0.1 --port 5173 --strictPort
  if ($LASTEXITCODE -ne 0) { throw 'The frontend stopped with an error. Close an existing preview on port 5173 before restarting.' }
} finally { Pop-Location; $env:Path=$oldPath }
