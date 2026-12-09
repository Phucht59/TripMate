param([switch]$ReuseMockBuild)
. "$PSScriptRoot/common.ps1"
Assert-NoCredentialEnv
$lock = Require-Locks
Assert-ToolVersions $lock
Require-LoopbackPortsFree
if (Test-Path -LiteralPath $InteractiveMarker) { throw 'Stop the interactive fixture session first.' }
$chrome = if ($env:CHROME_EXECUTABLE) { $env:CHROME_EXECUTABLE } else {
    Join-Path $env:ProgramFiles 'Google/Chrome/Application/chrome.exe'
}
if (-not (Test-Path -LiteralPath $chrome -PathType Leaf)) { throw 'Chrome is required for the B13G mock review.' }
$id = (Get-Date).ToUniversalTime().ToString('yyyyMMddTHHmmssfffZ')
$run = Join-Path $EvidenceDir "b13g-tests-$id"
New-Item -ItemType Directory -Path $run | Out-Null
$commit = (& git -C $Root rev-parse HEAD | Out-String).Trim()
$clean = -not [bool]((& git -C $Root status --porcelain | Out-String).Trim())
$offlineLog = Join-Path $run 'offline.tap'
$flutterLog = Join-Path $run 'flutter-sync.log'
$emulatorLog = Join-Path $run 'emulator.log'
Push-Location $Root
try {
    & node --test --test-reporter=tap firebase/tests/b13g.test.mjs firebase/tests/b13f.test.mjs | Tee-Object -FilePath $offlineLog
    if ($LASTEXITCODE -ne 0) { throw 'B13G offline regression failed.' }
    Push-Location (Join-Path $Root 'app')
    try {
        & flutter test --no-pub --reporter expanded test/b13_sync_test.dart | Tee-Object -FilePath $flutterLog
        if ($LASTEXITCODE -ne 0) { throw 'Flutter sync regression failed.' }
    } finally { Pop-Location }
    if (-not $ReuseMockBuild) {
        $fixture = "import {writeFileSync} from 'node:fs'; import {web} from './firebase/tests/b13g-fixture.mjs'; import {sha256} from './firebase/b13c/pilot.mjs'; const canonical=JSON.stringify(web); writeFileSync('.local/b13g-fixture-web.json',canonical); console.log(sha256(canonical));"
        $digest = (& node --input-type=module -e $fixture | Out-String).Trim()
        if ($LASTEXITCODE -ne 0) { throw 'B13G fixture Web options could not be generated.' }
        & "$PSScriptRoot/build-sandbox.ps1" -Project tripmate-518b6 -B13EWebOptions .local/b13g-fixture-web.json -WebOptionsSha256 $digest -B13GFixture
    }
    if (-not (Test-Path -LiteralPath (Join-Path $Root 'app/build/b13g-mock-sandbox/main.dart.js'))) {
        throw 'B13G mock build is missing.'
    }
    Push-Location (Join-Path $Root 'firebase/tests/browser')
    try { Invoke-Checked 'npm.cmd' @('ci','--no-audit','--no-fund') }
    finally { Pop-Location }
    $settings = @{TRIPMATE_RUN_KIND='b13g-mock'; TRIPMATE_B13G_EVIDENCE=$run; CHROME_EXECUTABLE=$chrome;
        CI='true'; NO_UPDATE_NOTIFIER='1'; HTTP_PROXY='http://127.0.0.1:1'; HTTPS_PROXY='http://127.0.0.1:1';
        NO_PROXY='127.0.0.1,localhost'; NODE_USE_ENV_PROXY='1'}
    $prior = @{}
    try {
        foreach ($key in $settings.Keys) {
            $prior[$key] = [Environment]::GetEnvironmentVariable($key,'Process')
            [Environment]::SetEnvironmentVariable($key,$settings[$key],'Process')
        }
        Push-Location (Join-Path $Root 'firebase')
        try {
            & (Firebase-Cli) 'emulators:exec' '--only' 'auth,firestore' '--project' 'tripmate-518b6' '--config' 'firebase.json' '--non-interactive' 'node --test tests/b13g-emulator.test.mjs' |
                Tee-Object -FilePath $emulatorLog
            if ($LASTEXITCODE -ne 0) { throw 'B13G full mock pilot failed.' }
        } finally { Pop-Location }
    } finally {
        foreach ($key in $prior.Keys) { [Environment]::SetEnvironmentVariable($key,$prior[$key],'Process') }
    }
    $afterCommit = (& git -C $Root rev-parse HEAD | Out-String).Trim()
    $afterClean = -not [bool]((& git -C $Root status --porcelain | Out-String).Trim())
    if ($commit -ne $afterCommit -or $clean -ne $afterClean) { throw 'Checkout changed during B13G verification.' }
    [ordered]@{result='PASS'; scope='HTTPS_SHAPE_MOCK_WITH_LOOPBACK_EMULATOR'; commit=$commit; gitClean=$clean;
        offlineLogSha256=(Get-FileHash -Algorithm SHA256 $offlineLog).Hash.ToLowerInvariant();
        flutterLogSha256=(Get-FileHash -Algorithm SHA256 $flutterLog).Hash.ToLowerInvariant();
        emulatorLogSha256=(Get-FileHash -Algorithm SHA256 $emulatorLog).Hash.ToLowerInvariant();
        fullBrowserReceiptSha256=(Get-FileHash -Algorithm SHA256 (Join-Path $run 'mock-flutter/receipt.json')).Hash.ToLowerInvariant();
        diagnosticBrowserReceiptSha256=(Get-FileHash -Algorithm SHA256 (Join-Path $run 'r1-flutter/receipt.json')).Hash.ToLowerInvariant();
        standaloneBrowserReceiptSha256=(Get-FileHash -Algorithm SHA256 (Join-Path $run 'standalone-flutter/receipt.json')).Hash.ToLowerInvariant();
        standaloneFollowupBrowserReceiptSha256=(Get-FileHash -Algorithm SHA256 (Join-Path $run 'standalone-r2-r5-flutter/receipt.json')).Hash.ToLowerInvariant();
        standaloneFollowupPhaseReceiptSha256=(Get-FileHash -Algorithm SHA256 (Join-Path $run 'standalone-r2-r5-flutter/phase-receipt.json')).Hash.ToLowerInvariant();
        iamFailureCleanupReceiptSha256=(Get-FileHash -Algorithm SHA256 (Join-Path $run 'iam-cleanup-flutter/phase-receipt.json')).Hash.ToLowerInvariant();
        toolchainLockSha256=(Get-FileHash -Algorithm SHA256 (Join-Path $Root 'toolchain.lock.json')).Hash.ToLowerInvariant();
        gateB='BLOCKED'; cloudMutations=0; historicalAcceptanceNotRun=128
    } | ConvertTo-Json | Set-Content -Encoding utf8 (Join-Path $run 'receipt.json')
    Write-Host "B13G receipt: $run/receipt.json"
} finally { Pop-Location }
