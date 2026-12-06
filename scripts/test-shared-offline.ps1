param(
    [ValidateRange(1024,65535)][int]$PreviewPort = 7418,
    [ValidateSet('Chrome', 'Edge')][string]$Browser = 'Chrome',
    [ValidateSet('none', 'view', 'list')][string]$Expiry = 'none',
    [switch]$Mixed,
    [switch]$RevokeOwner,
    [switch]$PolicyChange,
    [switch]$AccountSwitch,
    [switch]$PrivateStories,
    [switch]$ReviewValidation,
    [switch]$Registration,
    [switch]$AccountLifecycle,
    [switch]$CommunityVietnamese,
    [switch]$FeedListeners,
    [switch]$SavedRecovery,
    [switch]$TripLostResponse,
    [switch]$DestinationStoriesRetry
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$activate = Join-Path $root '.local/activate.ps1'
if (Test-Path -LiteralPath $activate) { . $activate }
$previousBrowser = $env:CHROME_EXECUTABLE
$previousRegistrationEnv = @{
    GCLOUD_PROJECT = $env:GCLOUD_PROJECT
    FIRESTORE_EMULATOR_HOST = $env:FIRESTORE_EMULATOR_HOST
    FIREBASE_AUTH_EMULATOR_HOST = $env:FIREBASE_AUTH_EMULATOR_HOST
    TRIPMATE_RUN_KIND = $env:TRIPMATE_RUN_KIND
    CI = $env:CI
}
$env:CHROME_EXECUTABLE = if ($Browser -eq 'Edge') {
    Join-Path ${env:ProgramFiles(x86)} 'Microsoft/Edge/Application/msedge.exe'
} else { Join-Path $env:ProgramFiles 'Google/Chrome/Application/chrome.exe' }
Push-Location $root
try {
    $evidence = '.local/afterglow-shared-offline/' + (Get-Date -Format 'yyyyMMdd-HHmmss-fff')
    $directory = (New-Item -ItemType Directory -Force -Path $evidence).FullName
    $authPort = 9197
    $firestorePort = 8183
    Copy-Item -LiteralPath 'firebase/firestore.rules' -Destination (Join-Path $directory 'firestore.rules')
    Copy-Item -LiteralPath 'firebase/firestore.indexes.json' -Destination (Join-Path $directory 'firestore.indexes.json')
    $config = [ordered]@{
        firestore = @{ rules = 'firestore.rules'; indexes = 'firestore.indexes.json' }
        emulators = @{
            auth = @{ host = '127.0.0.1'; port = $authPort }
            firestore = @{ host = '127.0.0.1'; port = $firestorePort }
            hub = @{ host = '127.0.0.1'; port = 9445 }
            logging = @{ host = '127.0.0.1'; port = 9455 }
            ui = @{ enabled = $false }
        }
    }
    $configPath = Join-Path $directory 'firebase.json'
    [IO.File]::WriteAllText($configPath, (ConvertTo-Json $config -Depth 8))
    $testCommand = "node firebase/tests/browser/shared-offline.mjs $PreviewPort $authPort $firestorePort $evidence/$($Browser.ToLowerInvariant())"
    if ($PrivateStories) { $testCommand = "node firebase/tests/browser/private-stories.mjs $PreviewPort $authPort $firestorePort $evidence/$($Browser.ToLowerInvariant())" }
    if ($ReviewValidation) { $testCommand = "node firebase/tests/browser/review-validation.mjs $PreviewPort $authPort $firestorePort $evidence/$($Browser.ToLowerInvariant())" }
    if ($Registration) {
        $env:GCLOUD_PROJECT = 'demo-tripmate-foundation'
        $env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:$firestorePort"
        $env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:$authPort"
        $env:TRIPMATE_RUN_KIND = 'canonical-ephemeral'
        $env:CI = 'true'
        $testCommand = 'node --test --test-concurrency=1 firebase/tests/afterglow-registration.test.mjs'
    }
    if ($AccountLifecycle) {
        $env:GCLOUD_PROJECT = 'demo-tripmate-foundation'
        $env:FIRESTORE_EMULATOR_HOST = "127.0.0.1:$firestorePort"
        $env:FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:$authPort"
        $env:TRIPMATE_RUN_KIND = 'canonical-ephemeral'
        $env:CI = 'true'
        $testCommand = 'node firebase/tests/run-afterglow-account-lifecycle.mjs'
    }
    if ($CommunityVietnamese) { $testCommand = "node firebase/tests/browser/community-vietnamese.mjs $PreviewPort $authPort $firestorePort $evidence/$($Browser.ToLowerInvariant())" }
    if ($FeedListeners) { $testCommand = "node firebase/tests/browser/feed-listeners.mjs $PreviewPort $authPort $firestorePort $evidence/$($Browser.ToLowerInvariant())" }
    if ($SavedRecovery) { $testCommand = "node firebase/tests/browser/saved-recovery.mjs $PreviewPort $authPort $firestorePort $evidence/$($Browser.ToLowerInvariant())" }
    if ($TripLostResponse) { $testCommand = "node firebase/tests/browser/trip-lost-response.mjs $PreviewPort $authPort $firestorePort $evidence/$($Browser.ToLowerInvariant())" }
    if ($DestinationStoriesRetry) { $testCommand = "node firebase/tests/browser/destination-stories-retry.mjs $PreviewPort $authPort $firestorePort $evidence/$($Browser.ToLowerInvariant())" }
    if ($Expiry -ne 'none') { $testCommand += " --expiry-$Expiry" }
    if ($Mixed) { $testCommand += ' --mixed' }
    if ($RevokeOwner) { $testCommand += ' --revoke-owner' }
    if ($PolicyChange) { $testCommand += ' --policy-change' }
    if ($AccountSwitch) { $testCommand += ' --account-switch' }
    & node firebase/node_modules/firebase-tools/lib/bin/firebase.js emulators:exec `
        --project demo-tripmate-foundation --only auth,firestore --config $configPath $testCommand
    if ($LASTEXITCODE -ne 0) { throw "Shared offline test failed. Evidence is in $evidence." }
    if ($Registration) {
        $receipt = [ordered]@{
            status = 'PASS'
            runAtUtc = [DateTime]::UtcNow.ToString('o')
            project = 'demo-tripmate-foundation'
            authContext = 'synthetic verified-password rules test context; no email was sent'
            checks = @(
                'verified member enrollment atomically creates member, profile and directory records'
                'unverified enrollment and duplicate handles are denied'
                'real-user profile edits sync to the public directory'
                'synthetic seed profiles and posts stay isolated from production queries'
            )
            limitations = 'Local rules only; no live Auth request/email, deployed rules or production worker was exercised.'
        }
        [IO.File]::WriteAllText((Join-Path $directory 'registration-receipt.json'), (ConvertTo-Json $receipt -Depth 8))
    }
    if ($AccountLifecycle) {
        $receipt = [ordered]@{
            status = 'PASS'
            runAtUtc = [DateTime]::UtcNow.ToString('o')
            project = 'demo-tripmate-foundation'
            emulator = 'isolated loopback Auth/Firestore'
            checks = @(
                'account suppression removes authored comments, reviews, likes and follows'
                'reaction totals stay consistent after like cleanup'
                'disabled accounts cannot restore access or write new social data'
                'inbox access is revoked and paged messages remain participant-scoped'
                'local publication worker rejects non-loopback endpoints'
            )
            limitations = 'Local emulator fixtures only; production retention and account-deletion workers remain unavailable.'
        }
        [IO.File]::WriteAllText((Join-Path $directory 'account-lifecycle-receipt.json'), (ConvertTo-Json $receipt -Depth 8))
    }
    Write-Output "Evidence is in $evidence"
} finally {
    $env:CHROME_EXECUTABLE = $previousBrowser
    if ($Registration -or $AccountLifecycle) {
        foreach ($name in $previousRegistrationEnv.Keys) {
            [Environment]::SetEnvironmentVariable($name, $previousRegistrationEnv[$name], 'Process')
        }
    }
    Pop-Location
}
