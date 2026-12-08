param(
  [int]$Port = 4177,
  [switch]$BuildOnly
)

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

. "$repoRoot\.local\activate.ps1"

Set-Location "$repoRoot\app"
Write-Host "Building TripMate V7 Local Prototype (Flutter Web)..." -ForegroundColor Cyan
flutter build web -t lib/main_v7.dart --output build/web_v7 --no-tree-shake-icons --no-web-resources-cdn
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

Set-Location $repoRoot
if ($BuildOnly) {
  Write-Host "Build completed: app/build/web_v7" -ForegroundColor Green
  exit 0
}

Write-Host "Serving TripMate V7 at http://127.0.0.1:$Port" -ForegroundColor Green
node "$repoRoot\scripts\v7-serve.mjs" "$repoRoot\app\build\web_v7" $Port
