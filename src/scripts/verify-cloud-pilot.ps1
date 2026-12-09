param([switch]$B13F)
. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
Require-LoopbackPortsFree
if (Test-Path -LiteralPath $InteractiveMarker) { throw 'Stop the interactive fixture session first.' }

$runId = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ')
$prefix = if ($B13F) { 'b13f-tests' } else { 'b13c' }
$runDir = Join-Path $EvidenceDir "$prefix-$runId"
New-Item -ItemType Directory -Path $runDir | Out-Null
$variables = @('GCLOUD_PROJECT','FIRESTORE_EMULATOR_HOST','FIREBASE_AUTH_EMULATOR_HOST',
    'TRIPMATE_RUN_KIND','CI','NO_UPDATE_NOTIFIER','HTTP_PROXY','HTTPS_PROXY','NO_PROXY','NODE_USE_ENV_PROXY')
$prior = @{}
foreach ($key in $variables) { $prior[$key] = [Environment]::GetEnvironmentVariable($key,'Process') }
Push-Location (Join-Path $Root 'firebase')
try {
    if ($B13F) {
        & node --test --test-reporter=tap tests/b13c-offline.test.mjs tests/b13d-gate-a.test.mjs tests/b13e.test.mjs tests/b13f.test.mjs |
            Tee-Object -FilePath (Join-Path $runDir 'offline-tests.tap')
        if ($LASTEXITCODE -ne 0) { throw "B13F offline regression failed (exit $LASTEXITCODE)." }
    } else {
        Invoke-Checked 'node' @('--test','tests/b13c-offline.test.mjs')
        Invoke-Checked 'node' @('--test','tests/b13d-gate-a.test.mjs')
    }
    $day = (Get-Date).ToUniversalTime().ToString('yyyy-MM-dd')
    Invoke-Checked 'node' @('b13c/smoke.mjs','--project','tripmate-518b6','--date',$day,'--output',$runDir)
    Set-DemoEnv 'b13c-emulator'
    $env:NO_UPDATE_NOTIFIER = '1'
    $env:HTTP_PROXY = 'http://127.0.0.1:1'
    $env:HTTPS_PROXY = 'http://127.0.0.1:1'
    $env:NO_PROXY = '127.0.0.1,localhost'
    $env:NODE_USE_ENV_PROXY = '1'
    $emulatorCommand = 'node --test --test-concurrency=1 tests/b13c-emulator.test.mjs tests/b13d-gate-a-emulator.test.mjs'
    if ($B13F) { $emulatorCommand += ' tests/b13f-emulator.test.mjs' }
    $argsList = @('emulators:exec','--only','firestore','--project',$DemoProject,'--config','firebase.json',
        '--non-interactive',$emulatorCommand)
    & (Firebase-Cli) @argsList | Tee-Object -FilePath (Join-Path $runDir 'emulator.log')
    if ($LASTEXITCODE -ne 0) { throw "B13C Emulator tests failed (exit $LASTEXITCODE)." }
    if ($B13F) {
        [ordered]@{result='PASS'; scope='OFFLINE_AND_LOOPBACK_EMULATOR'; commit=(& git rev-parse HEAD | Out-String).Trim();
            gitClean=-not [bool]((& git status --porcelain | Out-String).Trim());
            toolchainLockSha256=(Get-FileHash -Algorithm SHA256 (Join-Path $Root 'toolchain.lock.json')).Hash.ToLowerInvariant();
            offlineLog='offline-tests.tap'; emulatorLog='emulator.log';
            offlineLogSha256=(Get-FileHash -Algorithm SHA256 (Join-Path $runDir 'offline-tests.tap')).Hash.ToLowerInvariant();
            emulatorLogSha256=(Get-FileHash -Algorithm SHA256 (Join-Path $runDir 'emulator.log')).Hash.ToLowerInvariant();
            cloudMutations=0; historicalAcceptanceNotRun=128
        } | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $runDir 'b13f-receipt.json')
    }
    Write-Host "B13C offline receipt: $runDir/receipt.json"
} finally {
    Pop-Location
    foreach ($entry in $prior.GetEnumerator()) {
        [Environment]::SetEnvironmentVariable($entry.Key,$entry.Value,'Process')
    }
}
