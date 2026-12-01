# Offline build only. Neither the command nor its artifact admits a project.
param([Parameter(Mandatory)][ValidatePattern('^[a-z][a-z0-9-]{4,28}[a-z0-9]$')][string]$Project)
. "$PSScriptRoot/common.ps1"
if ($Project.StartsWith('demo-')) { throw 'Use run-local.ps1 for Emulator.' }
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
$profile = Join-Path $Root 'app/build/cloud-sandbox'
Push-Location (Join-Path $Root 'firebase')
try {
    Invoke-Checked 'node' @('prepare-web.mjs')
} finally { Pop-Location }
Push-Location (Join-Path $Root 'app')
try {
    Invoke-Checked 'flutter' @('build','web','--no-pub','--no-web-resources-cdn',
        '--no-wasm-dry-run','--optimization-level=1','--pwa-strategy=none',
        '--target=lib/main_cloud.dart',"--output=$profile",
        '--dart-define=TRIPMATE_MODE=CLOUD_SANDBOX',
        '--dart-define=TRIPMATE_SANDBOX_WEB_PROFILE=true',"--dart-define=TRIPMATE_PROJECT=$Project")
} finally { Pop-Location }
$index = Join-Path $profile 'index.html'
$html = [IO.File]::ReadAllText($index)
$localPolicy = "connect-src 'self' http://127.0.0.1:8080 http://127.0.0.1:9099;"
if ([regex]::Matches($html,[regex]::Escape($localPolicy)).Count -ne 1) {
    throw 'The source connect policy changed. Review before using this build.'
}
$sandboxPolicy = "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://firestore.googleapis.com;"
$html = $html.Replace($localPolicy,$sandboxPolicy).Replace(
    "Keep the local fixture, including the SDK's reconnect path, on loopback.",
    'Sandbox transport policy. Firestore Rules govern access.')
[IO.File]::WriteAllText($index,$html)
Write-Host "Prepared sandbox build at $profile. The owner admission gate is separate."
