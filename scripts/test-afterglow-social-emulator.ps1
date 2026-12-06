$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$firebase = Join-Path $root 'firebase'
$cli = Join-Path $firebase 'node_modules/firebase-tools/lib/bin/firebase.js'
if (-not (Test-Path -LiteralPath $cli)) { throw 'Firebase CLI dependency is missing.' }

$startedAt = [DateTimeOffset]::UtcNow
$runId = $startedAt.ToString('yyyyMMdd-HHmmss-fff')
$receiptDirectory = Join-Path $root ('.local/afterglow-social-emulator/' + $runId)
New-Item -ItemType Directory -Path $receiptDirectory -Force | Out-Null
$logPath = Join-Path $receiptDirectory 'emulator.log'

$previousJavaHome = $env:JAVA_HOME
$previousPath = $env:Path
$previousRunKind = $env:TRIPMATE_RUN_KIND
$previousProject = $env:GCLOUD_PROJECT
$previousAuthHost = $env:FIREBASE_AUTH_EMULATOR_HOST
$previousFirestoreHost = $env:FIRESTORE_EMULATOR_HOST
$previousMetadataDetection = $env:METADATA_SERVER_DETECTION
$runtimeNode = $env:Path
$javaMajor = 0
$exitCode = 1
$output = [System.Collections.Generic.List[string]]::new()

try {
    $portableNode = Join-Path $root '.local/toolchains/node22/node_modules/node/bin'
    if (Test-Path -LiteralPath (Join-Path $portableNode 'node.exe')) {
        $version = & (Join-Path $portableNode 'node.exe') --version
        if ($version -match '^v22\.') { $env:Path = $portableNode + [IO.Path]::PathSeparator + $env:Path }
    }
    $runtimeNode = (& node --version)

    $toolchain = Join-Path $root '.local/toolchains/jdk21'
    $portableJava = Get-ChildItem -LiteralPath $toolchain -Directory -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'bin/java.exe') } |
        Select-Object -First 1
    if ($portableJava) {
        $env:JAVA_HOME = $portableJava.FullName
        $env:Path = (Join-Path $portableJava.FullName 'bin') + [IO.Path]::PathSeparator + $env:Path
    }
    $javaInfo = [Diagnostics.ProcessStartInfo]::new()
    $javaInfo.FileName = (Get-Command java -ErrorAction Stop).Source
    $javaInfo.Arguments = '-version'
    $javaInfo.RedirectStandardError = $true
    $javaInfo.UseShellExecute = $false
    $javaProcess = [Diagnostics.Process]::Start($javaInfo)
    $javaVersionText = $javaProcess.StandardError.ReadToEnd()
    $javaProcess.WaitForExit()
    if ($javaProcess.ExitCode -ne 0) { throw 'Could not read the configured Java runtime version.' }
    if ($javaVersionText -match 'version "([0-9]+)') { $javaMajor = [int]$Matches[1] }
    if ($javaMajor -lt 21) { throw 'Firebase Emulators require JDK 21 or newer.' }

    $env:TRIPMATE_RUN_KIND = 'canonical-ephemeral'
    $env:METADATA_SERVER_DETECTION = 'none'
    Push-Location $firebase
    try {
        $arguments = @('emulators:exec', '--project', 'demo-tripmate-foundation',
            '--config', 'afterglow-social-emulator.json', '--only', 'auth,firestore',
            '--non-interactive', 'node --test --test-concurrency=1 tests/b09.test.mjs tests/afterglow-destination-stories.test.mjs')
        $nativeErrorAction = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            & node $cli @arguments 2>&1 | Tee-Object -FilePath $logPath | ForEach-Object { $output.Add($_.ToString()) }
            $exitCode = $LASTEXITCODE
        } finally { $ErrorActionPreference = $nativeErrorAction }
    } finally { if ((Get-Location).Path -eq $firebase) { Pop-Location } }
} finally {
    $env:JAVA_HOME = $previousJavaHome
    $env:Path = $previousPath
    $env:TRIPMATE_RUN_KIND = $previousRunKind
    $env:GCLOUD_PROJECT = $previousProject
    $env:FIREBASE_AUTH_EMULATOR_HOST = $previousAuthHost
    $env:FIRESTORE_EMULATOR_HOST = $previousFirestoreHost
    $env:METADATA_SERVER_DETECTION = $previousMetadataDetection
}

$finishedAt = [DateTimeOffset]::UtcNow
$passed = $exitCode -eq 0 -and (($output -join "`n") -match 'destination story versions require a current published post') -and
    (($output -join "`n") -match 'B09-I01 complete distinct-account social loop')
$receipt = [ordered]@{
    result = if ($passed) { 'PASS' } else { 'FAIL' }
    startedAtUtc = $startedAt.ToString('o')
    finishedAtUtc = $finishedAt.ToString('o')
    project = 'demo-tripmate-foundation'
    emulatorPorts = @{ auth = 19829; firestore = 19830 }
    runtimeNodeVersion = $runtimeNode
    javaMajor = $javaMajor
    assertions = @(
        'catalog seed publishes place and guide attachment projections',
        'publication writes a current attachment projection to the post header',
        'editing away an attachment clears the post-header projection',
        'members can read the current projection and strangers cannot',
        'withdrawn or stale versions remain denied',
        'post headers and versions are hidden when the author is disabled'
    )
    firebaseProjectContacted = $false
    paidServicesUsed = $false
    log = $logPath
    output = @($output)
}
$receiptPath = Join-Path $receiptDirectory 'receipt.json'
ConvertTo-Json -InputObject $receipt -Depth 7 | Set-Content -LiteralPath $receiptPath -Encoding utf8
Write-Output "AFTERGLOW_SOCIAL_EMULATOR_RECEIPT=$receiptPath"
if (-not $passed) { throw "Social publication and access emulator checks failed ($exitCode). See $logPath." }
