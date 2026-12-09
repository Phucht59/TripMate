$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$firebase = Join-Path $root 'firebase'
$cli = Join-Path $firebase 'node_modules/firebase-tools/lib/bin/firebase.js'
if (-not (Test-Path -LiteralPath $cli)) { throw 'Firebase CLI dependency is missing.' }

$startedAt = [DateTimeOffset]::UtcNow
$runId = $startedAt.ToString('yyyyMMdd-HHmmss-fff')
$receiptDirectory = Join-Path $root ('.local/afterglow-backend-recovery/' + $runId)
$snapshot = Join-Path $receiptDirectory 'export'
New-Item -ItemType Directory -Path $receiptDirectory -Force | Out-Null
$seedLog = Join-Path $receiptDirectory 'seed.log'
$restoreLog = Join-Path $receiptDirectory 'restore.log'

$previousJavaHome = $env:JAVA_HOME
$previousPath = $env:Path
$previousAuthHost = $env:FIREBASE_AUTH_EMULATOR_HOST
$previousStorageHost = $env:FIREBASE_STORAGE_EMULATOR_HOST
$previousFirestoreHost = $env:FIRESTORE_EMULATOR_HOST
$previousProject = $env:GCLOUD_PROJECT
$previousMetadataDetection = $env:METADATA_SERVER_DETECTION
$runtimeNode = $env:Path
$javaMajor = 0
$seedExit = 1
$restoreExit = 1
$runOutput = [System.Collections.Generic.List[string]]::new()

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

    $env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:19819'
    $env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:19820'
    $env:FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:19821'
    $project = 'demo-tripmate-backend-recovery'
    $env:METADATA_SERVER_DETECTION = 'none'
    $config = 'firebase/afterglow-backend-recovery-emulator.json'
    $test = 'firebase/tests/afterglow-backend-recovery.mjs'

    Push-Location $root
    try {
        $seedArgs = @('emulators:exec', '--project', $project, '--config', $config,
            '--only', 'auth,firestore,storage', '--export-on-exit', $snapshot,
            "node $test seed")
        $nativeErrorAction = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            & node $cli @seedArgs 2>&1 | Tee-Object -FilePath $seedLog | ForEach-Object {
                $runOutput.Add($_.ToString())
            }
            $seedExit = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $nativeErrorAction
        }
        if ($seedExit -ne 0) { throw "Synthetic recovery seed/export failed. See $seedLog." }

        $restoreArgs = @('emulators:exec', '--project', $project, '--config', $config,
            '--only', 'auth,firestore,storage', '--import', $snapshot,
            "node $test verify")
        $nativeErrorAction = $ErrorActionPreference
        $ErrorActionPreference = 'Continue'
        try {
            & node $cli @restoreArgs 2>&1 | Tee-Object -FilePath $restoreLog | ForEach-Object {
                $runOutput.Add($_.ToString())
            }
            $restoreExit = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $nativeErrorAction
        }
        if ($restoreExit -ne 0) { throw "Auth, Firestore and Storage restore verification failed. See $restoreLog." }
    } finally {
        if ((Get-Location).Path -eq $root) { Pop-Location }
    }
} finally {
    $env:JAVA_HOME = $previousJavaHome
    $env:Path = $previousPath
    $env:FIREBASE_AUTH_EMULATOR_HOST = $previousAuthHost
    $env:FIRESTORE_EMULATOR_HOST = $previousFirestoreHost
    $env:FIREBASE_STORAGE_EMULATOR_HOST = $previousStorageHost
    $env:GCLOUD_PROJECT = $previousProject
    $env:METADATA_SERVER_DETECTION = $previousMetadataDetection
}

$finishedAt = [DateTimeOffset]::UtcNow
$passed = $seedExit -eq 0 -and $restoreExit -eq 0 -and
    (($runOutput -join "`n") -match 'BACKEND_RECOVERY=PASS')
$receipt = [ordered]@{
    result = if ($passed) { 'PASS' } else { 'FAIL' }
    startedAtUtc = $startedAt.ToString('o')
    finishedAtUtc = $finishedAt.ToString('o')
    project = 'demo-tripmate-backend-recovery'
    services = @('Auth Emulator', 'Firestore Emulator', 'Storage Emulator')
    runtimeNodeVersion = $runtimeNode
    javaMajor = $javaMajor
    restoredChecks = @(
        'email-verified password account can sign in after import',
        'owner can still read the private story draft through Firestore Rules',
        'another member remains denied from the private story draft',
        'live membership revocation ends the authorized member listener',
        'private Storage object bytes and metadata survive export/import',
        'direct client Storage reads remain denied after restore'
    )
    firebaseProjectContacted = $false
    paidServicesUsed = $false
    snapshot = $snapshot
    logs = @($seedLog, $restoreLog)
    output = @($runOutput)
}
$receiptPath = Join-Path $receiptDirectory 'receipt.json'
ConvertTo-Json -InputObject $receipt -Depth 7 | Set-Content -LiteralPath $receiptPath -Encoding utf8
Write-Output "BACKEND_RECOVERY_RECEIPT=$receiptPath"
if (-not $passed) { throw 'Backend recovery rehearsal failed.' }
