param([ValidateSet('Auto','Fixture','Singapore','SingaporeWebV1')][string]$Catalog='Auto')
. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$null=Require-Locks
Require-InteractiveDemo
Set-DemoEnv 'interactive-demo'
Invoke-Checked (Join-Path $Root 'data_pipeline/.venv/Scripts/python.exe') @((Join-Path $Root 'data_pipeline/publish_b04.py'))
Push-Location (Join-Path $Root 'firebase')
$previousCatalog = $env:TRIPMATE_CATALOG
try {
    $env:TRIPMATE_CATALOG = $Catalog
    Invoke-Checked npm.cmd @('run','seed:ui')
} finally {
    $env:TRIPMATE_CATALOG = $previousCatalog
    Pop-Location
}
