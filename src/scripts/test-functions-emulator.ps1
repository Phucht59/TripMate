$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$firebase = Join-Path $project 'firebase'
$cli = Join-Path $firebase 'node_modules/.bin/firebase.cmd'
if (-not (Test-Path -LiteralPath $cli)) { throw 'Firebase CLI dependency is missing.' }
$startedAt = [DateTimeOffset]::UtcNow
$runId = $startedAt.ToString('yyyyMMdd-HHmmss-fff')
$receiptDirectory = Join-Path $project ('.local/afterglow-functions-emulator/' + $runId)
New-Item -ItemType Directory -Path $receiptDirectory -Force | Out-Null

$previousJavaHome = $env:JAVA_HOME
$previousPath = $env:Path
$previousAuthHost = $env:FIREBASE_AUTH_EMULATOR_HOST
$previousStorageHost = $env:FIREBASE_STORAGE_EMULATOR_HOST
$previousMediaOrigins = $env:TRIPMATE_AFTERGLOW_MEDIA_ORIGINS
$previousFfmpegPath = $env:TRIPMATE_FFMPEG_PATH
$previousFfprobePath = $env:TRIPMATE_FFPROBE_PATH
$portableNode = Join-Path $project '.local/toolchains/node22/node_modules/node/bin'
if (Test-Path -LiteralPath (Join-Path $portableNode 'node.exe')) {
    $portableNodeVersion = & (Join-Path $portableNode 'node.exe') --version
    if ($portableNodeVersion -match '^v22\.') {
        $env:Path = $portableNode + [IO.Path]::PathSeparator + $env:Path
    }
}
$runtimePath = $env:Path
$runtimeNodeVersion = (& node --version)
$javaMajor = 0
$exitCode = 1
$runOutput = @()
try {
    $toolchain = Join-Path $project '.local/toolchains/jdk21'
    $portableJava = Get-ChildItem -LiteralPath $toolchain -Directory -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'bin/java.exe') } |
        Select-Object -First 1
    if ($portableJava) {
        $env:JAVA_HOME = $portableJava.FullName
        $env:Path = (Join-Path $portableJava.FullName 'bin') + [IO.Path]::PathSeparator + $runtimePath
    }
    $javaVersionText = (& java -version 2>&1 | Out-String)
    $javaMajor = 0
    if ($javaVersionText -match 'version "([0-9]+)') { $javaMajor = [int]$Matches[1] }
    if ($javaMajor -lt 21) { throw 'Firebase Emulators require JDK 21 or newer. Set JAVA_HOME or add a portable JDK under .local/toolchains/jdk21.' }

    Push-Location $firebase
    $env:FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9399'
    $env:FIREBASE_STORAGE_EMULATOR_HOST = '127.0.0.1:9298'
    $env:TRIPMATE_AFTERGLOW_MEDIA_ORIGINS = 'http://127.0.0.1:7415'
    $videoTools = Join-Path $project '.local/afterglow-media-tools/ffmpeg-9.1-essentials_build/bin'
    if ((Test-Path -LiteralPath (Join-Path $videoTools 'ffmpeg.exe')) -and
        (Test-Path -LiteralPath (Join-Path $videoTools 'ffprobe.exe'))) {
        $env:TRIPMATE_FFMPEG_PATH = (Resolve-Path (Join-Path $videoTools 'ffmpeg.exe')).Path
        $env:TRIPMATE_FFPROBE_PATH = (Resolve-Path (Join-Path $videoTools 'ffprobe.exe')).Path
    }
    & $cli emulators:exec --project demo-tripmate-functions `
        --config firebase-functions-emulator.json --only auth,firestore,functions,storage `
        'node test-functions-trigger.mjs' 2>&1 | Tee-Object -Variable runOutput
    $exitCode = $LASTEXITCODE
} finally {
    if ((Get-Location).Path -eq $firebase) { Pop-Location }
    $env:JAVA_HOME = $previousJavaHome
    $env:Path = $previousPath
    $env:FIREBASE_AUTH_EMULATOR_HOST = $previousAuthHost
    $env:FIREBASE_STORAGE_EMULATOR_HOST = $previousStorageHost
    $env:TRIPMATE_AFTERGLOW_MEDIA_ORIGINS = $previousMediaOrigins
    $env:TRIPMATE_FFMPEG_PATH = $previousFfmpegPath
    $env:TRIPMATE_FFPROBE_PATH = $previousFfprobePath
}

$finishedAt = [DateTimeOffset]::UtcNow
$passed = $exitCode -eq 0 -and ($runOutput -join "`n") -match 'FUNCTIONS_EMULATOR_TRIGGERS=PASS'
$receipt = [ordered]@{
    result = if ($passed) { 'PASS' } else { 'FAIL' }
    startedAtUtc = $startedAt.ToString('o')
    finishedAtUtc = $finishedAt.ToString('o')
    project = 'demo-tripmate-functions'
    services = @('Auth Emulator', 'Firestore Emulator', 'Functions Emulator', 'Storage Emulator')
    configuredFunctionsRuntime = 'nodejs22'
    localNodeVersion = $runtimeNodeVersion
    javaMajor = $javaMajor
    assertions = @(
        'verified-member trip edit including add-item',
        'unverified-member request denied by Rules',
        'story preview, publish, edit with asset retirement, and author removal',
        'verified image upload to private Storage and authorized draft/feed read',
        'unverified account and disallowed origin denied media access',
        'video transcode and playback rendition generation through the authenticated media function',
        'expired orphan cleanup on upload',
        'hourly retention handler removes expired media and seven operation groups, preserves fresh data, and is idempotent',
        'cross-owner share revocation denied by Rules',
        'owner share revocation',
        'trip and story deletion cleanup',
        'invalid server-side social intent rejected'
    )
    externalFirebaseProjectContacted = $false
    output = @($runOutput | ForEach-Object { $_.ToString() })
}
$receiptPath = Join-Path $receiptDirectory 'receipt.json'
ConvertTo-Json -InputObject $receipt -Depth 6 | Set-Content -LiteralPath $receiptPath -Encoding utf8
Write-Output "FUNCTIONS_EMULATOR_RECEIPT=$receiptPath"
if (-not $passed) { throw "Functions Emulator integration failed ($exitCode)." }
