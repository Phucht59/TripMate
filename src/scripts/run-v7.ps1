param(
  [int]$Port = 4177,
  [switch]$BuildOnly,
  [switch]$Qa,
  [switch]$Review
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

. "$repoRoot\.local\activate.ps1"

$accounts = -not ($Review -or $Qa)
$output = if ($accounts) { 'build/web_v7_accounts' } else { 'build/web_v7' }
[string[]]$defines = @()
if ($accounts) { $defines += '--dart-define=TRIPMATE_MODE=LOCAL_V7_ACCOUNTS' }
if ($Qa) { $defines += '--dart-define=TRIPMATE_V71_QA=true' }

node "$repoRoot\firebase\prepare-web.mjs"
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
Set-Location "$repoRoot\app"
Write-Host "Building TripMate V7 (Flutter Web)..." -ForegroundColor Cyan
flutter build web -t lib/main.dart --wasm --output $output --no-tree-shake-icons --no-web-resources-cdn @defines
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Set-Location $repoRoot
if ($BuildOnly) {
  Write-Host "Build completed: app/$output" -ForegroundColor Green
  exit 0
}

Write-Host "Serving TripMate V7 at http://127.0.0.1:$Port" -ForegroundColor Green
node "$repoRoot\scripts\v7-serve.mjs" "$repoRoot\app\$output" $Port
