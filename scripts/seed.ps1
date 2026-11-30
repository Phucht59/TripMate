. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$null=Require-Locks
$marker=Join-Path $LocalDir 'interactive-demo.pid'
if(-not (Test-Path $marker)){throw 'No interactive demo marker. Start scripts/run-local.ps1 -Mode Emulator first.'}
$processId=[int](Get-Content $marker -Raw)
if(-not (Get-Process -Id $processId -ErrorAction SilentlyContinue)){throw 'Stale emulator marker; do not seed.'}
foreach($p in @(9099,8080)){if(-not (Get-NetTCPConnection -LocalPort $p -State Listen -ErrorAction SilentlyContinue)){throw "Emulator port $p not listening."}}
Set-DemoEnv 'interactive-demo'
Invoke-Checked (Join-Path $Root 'data_pipeline/.venv/Scripts/python.exe') @((Join-Path $Root 'data_pipeline/publish_b04.py'))
Push-Location (Join-Path $Root 'firebase')
try {Invoke-Checked npm.cmd @('run','seed:ui')} finally {Pop-Location}
