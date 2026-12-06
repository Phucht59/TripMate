$ErrorActionPreference = 'Stop'
$project = Split-Path -Parent $PSScriptRoot
$firebase = Join-Path $project 'firebase'
$cli = Join-Path $firebase 'node_modules/.bin/firebase.cmd'
if (-not (Test-Path -LiteralPath $cli)) { throw 'Firebase CLI dependency is missing.' }

$previousJavaHome = $env:JAVA_HOME
$previousPath = $env:Path
$previousRunKind = $env:TRIPMATE_RUN_KIND
try {
    $toolchain = Join-Path $project '.local/toolchains/jdk21'
    $portableJava = Get-ChildItem -LiteralPath $toolchain -Directory -ErrorAction SilentlyContinue |
        Where-Object { Test-Path -LiteralPath (Join-Path $_.FullName 'bin/java.exe') } |
        Select-Object -First 1
    if ($portableJava) {
        $env:JAVA_HOME = $portableJava.FullName
        $env:Path = (Join-Path $portableJava.FullName 'bin') + [IO.Path]::PathSeparator + $previousPath
    }
    $javaVersionText = (& java -version 2>&1 | Out-String)
    $javaMajor = 0
    if ($javaVersionText -match 'version "([0-9]+)') { $javaMajor = [int]$Matches[1] }
    if ($javaMajor -lt 21) { throw 'Firebase Emulators require JDK 21 or newer. Set JAVA_HOME or add a portable JDK under .local/toolchains/jdk21.' }

    $env:TRIPMATE_RUN_KIND = 'canonical-ephemeral'
    Push-Location $firebase
    & $cli emulators:exec --project demo-tripmate-functions `
        --config firebase-functions-emulator.json --only auth,firestore `
        'node test-web-firestore-port.mjs'
    if ($LASTEXITCODE -ne 0) { throw "Web Firestore compatibility check failed ($LASTEXITCODE)." }
} finally {
    if ((Get-Location).Path -eq $firebase) { Pop-Location }
    $env:JAVA_HOME = $previousJavaHome
    $env:Path = $previousPath
    $env:TRIPMATE_RUN_KIND = $previousRunKind
}
