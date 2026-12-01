. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
Require-LoopbackPortsFree
if (Test-Path -LiteralPath $InteractiveMarker) { throw 'Stop the interactive fixture session first.' }

$runId = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ')
$runDir = Join-Path $EvidenceDir "b13c-$runId"
New-Item -ItemType Directory -Path $runDir | Out-Null
$variables = @('GCLOUD_PROJECT','FIRESTORE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST',
    'TRIPMATE_RUN_KIND','CI','NO_UPDATE_NOTIFIER','HTTP_PROXY','HTTPS_PROXY','NO_PROXY','NODE_USE_ENV_PROXY')
$prior = @{}
foreach ($key in $variables) { $prior[$key] = [Environment]::GetEnvironmentVariable($key,'Process') }
Push-Location (Join-Path $Root 'firebase')
try {
    Invoke-Checked 'node' @('--test','tests/b13c-offline.test.mjs')
    Invoke-Checked 'node' @('--test','tests/b13d-gate-a.test.mjs')
    $day = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')
    Invoke-Checked 'node' @('b13c/smoke.mjs','--project','tripmate-518b6','--date',$day,'--output',$runDir)
    Set-DemoEnv 'b13c-emulator'
    $env:NO_UPDATE_NOTIFIER = '1'
    $env:HTTP_PROXY = 'http://127.0.0.1:1'
    $env:HTTPS_PROXY = 'http://127.0.0.1:1'
    $env:NO_PROXY = '127.0.0.1,localhost'
    $env:NODE_USE_ENV_PROXY = '1'
    $argsList = @('emulators:exec','--only','firestore','--project',$DemoProject,'--config','firebase.json',
        '--non-interactive','node --test --test-concurrency=1 tests/b13c-emulator.test.mjs tests/b13d-gate-a-emulator.test.mjs')
    & (Firebase-Cli) @argsList | Tee-Object -FilePath (Join-Path $runDir 'emulator.log')
    if ($LASTEXITCODE -ne 0) { throw "B13C Emulator tests failed (exit $LASTEXITCODE)." }
    Write-Host "B13C offline receipt: $runDir/receipt.json"
} finally {
    Pop-Location
    foreach ($entry in $prior.GetEnumerator()) {
        [Environment]::SetEnvironmentVariable($entry.Key,$entry.Value,'Process')
    }
}
