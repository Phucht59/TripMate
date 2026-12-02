# Offline compilation. Serving a reviewed artifact and opening backend admission are separate.
param([Parameter(Mandatory)][ValidatePattern('^[a-z][a-z0-9-]{4,28}[a-z0-9]$')][string]$Project,
    [string]$B13EWebOptions,[string]$WebOptionsSha256,[switch]$B13GFixture)
. "$PSScriptRoot/common.ps1"
if ($Project.StartsWith('demo-')) { throw 'Use run-local.ps1 for Emulator.' }
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
$profile = Join-Path $Root 'app/build/cloud-sandbox'
$entry = 'lib/main_cloud.dart'
$pilotDefines = @()
if ($B13GFixture -and (-not $B13EWebOptions -or $B13EWebOptions -ne '.local/b13g-fixture-web.json')) {
    throw 'Use the generated B13G fixture Web options for the isolated mock build.'
}
if ($B13EWebOptions -or $WebOptionsSha256) {
    if ($Project -ne 'tripmate-518b6' -or -not $B13EWebOptions -or $WebOptionsSha256 -notmatch '^[a-f0-9]{64}$') {
        throw 'The B13E build requires the exact project, local Web options and their canonical SHA256.'
    }
    Push-Location $Root
    try { Invoke-Checked 'node' @('firebase/b13e/build-config.mjs','--web-options',$B13EWebOptions,
        '--canonical-sha256',$WebOptionsSha256) }
    finally { Pop-Location }
    $entry = '.dart_tool/b13e/main.dart'
    $pilotDefines = @('--dart-define=TRIPMATE_PILOT_DIAGNOSTICS=true')
    $profile = Join-Path $Root 'app/build/b13e-reviewed-sandbox'
    if ($B13GFixture) { $profile = Join-Path $Root 'app/build/b13g-mock-sandbox' }
}
Push-Location (Join-Path $Root 'firebase')
try {
    Invoke-Checked 'node' @('prepare-web.mjs')
} finally { Pop-Location }
Push-Location (Join-Path $Root 'app')
try {
    Invoke-Checked 'flutter' (@('build','web','--no-pub','--no-web-resources-cdn',
        '--no-wasm-dry-run','--optimization-level=1','--pwa-strategy=none',
        "--target=$entry","--output=$profile",
        '--dart-define=TRIPMATE_MODE=CLOUD_SANDBOX',
        '--dart-define=TRIPMATE_SANDBOX_WEB_PROFILE=true',"--dart-define=TRIPMATE_PROJECT=$Project") + $pilotDefines)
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
if ($B13EWebOptions) {
    Write-Host ('B13E main.dart.js SHA256 ' + (Get-FileHash -Algorithm SHA256 (Join-Path $profile 'main.dart.js')).Hash.ToLowerInvariant())
}
Write-Host "Prepared sandbox build at $profile. The owner admission gate is separate."
