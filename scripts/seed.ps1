. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$null=Require-Locks
Require-InteractiveDemo
Set-DemoEnv 'interactive-demo'
Invoke-Checked (Join-Path $Root 'data_pipeline/.venv/Scripts/python.exe') @((Join-Path $Root 'data_pipeline/publish_b04.py'))
Push-Location (Join-Path $Root 'firebase')
try {Invoke-Checked npm.cmd @('run','seed:ui')} finally {Pop-Location}
